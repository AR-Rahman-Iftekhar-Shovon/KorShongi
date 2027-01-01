"""Register of original papers at the office (S-04): what is held, since when, and who took it back."""

from datetime import date
from typing import Any

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.clock import dhaka_today
from app.models.client import Client
from app.models.original_paper import OriginalPaper
from app.services import audit_service
from app.services.audit_service import Who
from app.services.errors import InvalidData


class OriginalData(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(max_length=200)
    note: str = Field(default="", max_length=200)
    received_on: date


class ReturnData(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    ids: list[int] = Field(min_length=1, max_length=200)
    returned_on: date
    returned_to: str = Field(default="", max_length=200)


def _snapshot(p: OriginalPaper) -> dict[str, Any]:
    return {
        "client_id": p.client_id,
        "name": p.name,
        "note": p.note,
        "received_on": p.received_on.isoformat(),
        "returned_on": p.returned_on.isoformat() if p.returned_on else None,
        "returned_to": p.returned_to,
    }


def _record(db: Session, who: Who, action: str, paper: OriginalPaper, **values: Any) -> None:
    audit_service.record(db, who, f"original.{action}", "original_paper", paper.id, **values)


def list_originals(db: Session, client: Client) -> list[OriginalPaper]:
    """What the office holds first, oldest on top; then what went back, newest first."""
    papers = db.scalars(select(OriginalPaper).where(OriginalPaper.client_id == client.id)).all()
    held = sorted((p for p in papers if p.returned_on is None), key=lambda p: (p.received_on, p.id))
    back = sorted((p for p in papers if p.returned_on), key=lambda p: (p.returned_on, p.id), reverse=True)
    return held + back


def count_held(db: Session, client: Client) -> int:
    return db.scalar(
        select(func.count())
        .select_from(OriginalPaper)
        .where(OriginalPaper.client_id == client.id, OriginalPaper.returned_on.is_(None))
    )


def save_original(
    db: Session, client_id: int, paper: OriginalPaper | None, data: OriginalData, who: Who = "adviser"
) -> OriginalPaper:
    """Write down a new original (paper None) or correct one."""
    if not data.name:
        raise InvalidData("name_required", "name")
    if data.received_on > dhaka_today():
        raise InvalidData("future_date", "received_on")
    if paper is not None and paper.returned_on is not None and data.received_on > paper.returned_on:
        raise InvalidData("returned_before_received", "received_on")
    old = _snapshot(paper) if paper else None
    if paper is None:
        paper = OriginalPaper(client_id=client_id, returned_to="")
        db.add(paper)
    paper.name, paper.note, paper.received_on = data.name, data.note, data.received_on
    db.flush()
    new = _snapshot(paper)
    if old != new:
        _record(db, who, "updated" if old else "received", paper, old=old, new=new)
    db.commit()
    return paper


def return_originals(db: Session, client: Client, data: ReturnData, who: Who = "adviser") -> None:
    """Give one or more back together. All or nothing, so the register never shows half a handover."""
    if data.returned_on > dhaka_today():
        raise InvalidData("future_date", "returned_on")
    ids = set(data.ids)
    papers = db.scalars(
        select(OriginalPaper)
        .where(OriginalPaper.id.in_(ids), OriginalPaper.client_id == client.id)
        .with_for_update()
    ).all()
    if len(papers) != len(ids):
        raise InvalidData("unknown_original", "ids")
    if any(p.returned_on is not None for p in papers):
        raise InvalidData("already_returned", "ids")
    if any(data.returned_on < p.received_on for p in papers):
        raise InvalidData("returned_before_received", "returned_on")
    for p in papers:
        p.returned_on, p.returned_to = data.returned_on, data.returned_to
        new = {"returned_on": data.returned_on.isoformat(), "returned_to": data.returned_to}
        _record(db, who, "returned", p, new=new)
    db.commit()


def undo_return(db: Session, paper: OriginalPaper, who: Who = "adviser") -> OriginalPaper:
    """For a return marked by mistake."""
    if paper.returned_on is not None:
        old = {"returned_on": paper.returned_on.isoformat(), "returned_to": paper.returned_to}
        _record(db, who, "return_undone", paper, old=old)
        paper.returned_on, paper.returned_to = None, ""
        db.commit()
    return paper


def delete_original(db: Session, paper: OriginalPaper, who: Who = "adviser") -> None:
    """For an entry made by mistake. The audit log keeps what it said."""
    _record(db, who, "deleted", paper, old=_snapshot(paper))
    db.delete(paper)
    db.commit()
