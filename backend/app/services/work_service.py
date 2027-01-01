"""Works: what the adviser is doing for a client, and which papers are still missing (C-18)."""

import calendar
import re
from dataclasses import dataclass
from datetime import UTC, date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.clock import dhaka_today
from app.models.client import Client
from app.models.paper import Paper
from app.models.required_item import RequiredItem
from app.models.work import Work
from app.models.work_type import WorkType
from app.services import audit_service, follow_up_service, link_service
from app.services.audit_service import Who
from app.services.errors import InvalidData
from app.services.work_type_service import Repeats

ItemStatus = Literal["missing", "received", "not_needed"]


class ItemData(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    id: int | None = None  # set when editing an existing item
    paper_id: int | None = None
    name_bn: str = Field(default="", max_length=200)
    name_en: str = Field(default="", max_length=200)
    note: str = Field(default="", max_length=200)


class WorkData(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    repeats: Repeats | None = None  # None = as the kind of work says
    period: str = Field(default="", max_length=10)
    label: str = Field(default="", max_length=200)
    target_date: date | None = None
    notes: str = Field(default="", max_length=10_000)
    submitted_on: date | None = None
    reference: str = Field(default="", max_length=100)
    # None = the usual papers for a new work, or leave the papers alone when editing
    items: list[ItemData] | None = Field(default=None, max_length=100)


@dataclass
class AlsoNeeded:
    """The same paper is missing in another open work of this client or a linked one."""

    client: Client
    work: Work
    item: RequiredItem


def check_period(repeats: str, period: str) -> None:
    if repeats == "once":
        valid = period == ""
    elif repeats == "monthly":
        valid = re.fullmatch(r"20[0-9]{2}-(0[1-9]|1[0-2])", period) is not None
    elif repeats == "quarterly":
        valid = re.fullmatch(r"20[0-9]{2}-Q[1-4]", period) is not None
    else:
        m = re.fullmatch(r"(20[0-9]{2})-([0-9]{2})", period)
        valid = m is not None and (int(m[1]) + 1) % 100 == int(m[2])
    if not valid:
        raise InvalidData("invalid_period", "period")


_MONTHS_IN = {"monthly": 1, "quarterly": 3, "yearly": 12}


def _period_start(repeats: str, period: str) -> date:
    """First day of a period. Years run from July to June."""
    year = int(period[:4])
    if repeats == "monthly":
        return date(year, int(period[5:]), 1)
    if repeats == "quarterly":
        return date(year, int(period[6:]) * 3 - 2, 1)
    return date(year, 7, 1)


def _add_months(day: date, months: int) -> date:
    """Same day some months later, or the last day of that month: 31 January becomes 28 February."""
    index = day.year * 12 + day.month - 1 + months
    year, month = index // 12, index % 12 + 1
    return date(year, month, min(day.day, calendar.monthrange(year, month)[1]))


def next_period(work: Work) -> str | None:
    """The period after this work's, or None for work that does not repeat."""
    if work.repeats == "once":
        return None
    start = _add_months(_period_start(work.repeats, work.period), _MONTHS_IN[work.repeats])
    if work.repeats == "monthly":
        return f"{start:%Y-%m}"
    if work.repeats == "quarterly":
        return f"{start.year}-Q{(start.month + 2) // 3}"
    return f"{start.year}-{(start.year + 1) % 100:02d}"


def next_period_started(work: Work, today: date | None = None) -> bool:
    """Whether the next period has begun in Dhaka. Before that its papers do not exist yet."""
    period = next_period(work)
    today = today or dhaka_today()
    return period is not None and _period_start(work.repeats, period) <= today


def papers_again(work: Work) -> list[ItemData]:
    """This work's papers, to be asked for again. What was "not needed" is left out."""
    return [
        ItemData(paper_id=i.paper_id, name_bn=i.name_bn, name_en=i.name_en, note=i.note)
        for i in work.items
        if i.status != "not_needed"
    ]


def start_next_work(db: Session, work: Work, who: Who = "adviser") -> Work:
    """The same work for the next period, asking for the same papers again.

    Papers marked "not needed" are left out, and the adviser's own target date moves on by one period.
    Notes and proof of submission belong to the finished work and are not copied.
    """
    period = next_period(work)
    if period is None:
        raise InvalidData("does_not_repeat", "repeats")
    already = db.scalar(
        select(Work.id).where(
            Work.client_id == work.client_id,
            Work.work_type_id == work.work_type_id,
            Work.label == work.label,
            Work.period == period,
            Work.status != "cancelled",
        )
    )
    if already is not None:
        raise InvalidData("next_work_exists", "period")
    client = db.get_one(Client, work.client_id)
    months = _MONTHS_IN[work.repeats]
    data = WorkData(
        repeats=work.repeats,
        period=period,
        label=work.label,
        target_date=_add_months(work.target_date, months) if work.target_date else None,
        items=papers_again(work),
    )
    return create_work(db, client, work.work_type, data, who)


def _refuse_twin(db: Session, work: Work, work_type_id: int, period: str, label: str) -> None:
    """Two open works for the same thing would ask the client twice."""
    twin = db.scalar(
        select(Work.id).where(
            Work.client_id == work.client_id,
            Work.work_type_id == work_type_id,
            Work.period == period,
            Work.label == label,
            Work.status == "open",
            Work.id != (work.id or 0),
        )
    )
    if twin is not None:
        raise InvalidData("same_work_exists", "label")


def _snapshot(w: Work) -> dict[str, Any]:
    return {
        "repeats": w.repeats,
        "period": w.period,
        "label": w.label,
        "target_date": w.target_date.isoformat() if w.target_date else None,
        "notes": w.notes,
        "submitted_on": w.submitted_on.isoformat() if w.submitted_on else None,
        "reference": w.reference,
        "items": [[i.name_bn or i.name_en, i.note] for i in w.items],
    }


def _build_items(db: Session, work: Work, data: list[ItemData]) -> list[RequiredItem]:
    existing = {i.id: i for i in work.items}
    rows: list[RequiredItem] = []
    for n, d in enumerate(data):
        if d.id is None:
            row = RequiredItem(status="missing")
        elif d.id in existing:
            row = existing.pop(d.id)
        else:
            raise InvalidData("unknown_item", f"items.{n}.id")
        name_bn, name_en = d.name_bn, d.name_en
        if d.paper_id is not None:
            paper = db.get(Paper, d.paper_id)
            if paper is None:
                raise InvalidData("unknown_paper", f"items.{n}.paper_id")
            if not (name_bn or name_en):
                name_bn, name_en = paper.name_bn, paper.name_en
        if not (name_bn or name_en):
            raise InvalidData("name_required", f"items.{n}.name_bn")
        row.paper_id, row.name_bn, row.name_en, row.note, row.position = (
            d.paper_id,
            name_bn,
            name_en,
            d.note,
            n,
        )
        rows.append(row)
    return rows


def _apply(db: Session, work: Work, work_type: WorkType, data: WorkData) -> None:
    repeats = data.repeats or work.repeats or work_type.repeats
    check_period(repeats, data.period)
    _refuse_twin(db, work, work_type.id, data.period, data.label)
    if data.items is not None:
        work.items = _build_items(db, work, data.items)
    work.repeats = repeats
    for field in ("period", "label", "target_date", "notes", "submitted_on", "reference"):
        setattr(work, field, getattr(data, field))


def create_work(
    db: Session, client: Client, work_type: WorkType, data: WorkData, who: Who = "adviser"
) -> Work:
    work = add_work(db, client, work_type, data, who)
    db.commit()
    return work


def add_work(db: Session, client: Client, work_type: WorkType, data: WorkData, who: Who) -> Work:
    """create_work without the commit, for starting several together."""
    if client.archived_at is not None:
        raise InvalidData("client_archived", "client_id")
    if work_type.archived_at is not None:
        raise InvalidData("work_type_archived", "work_type_id")
    if data.items is None:
        data = data.model_copy(
            update={"items": [ItemData(paper_id=p.paper_id) for p in work_type.papers if p.usual]}
        )
    work = Work(client_id=client.id, status="open")
    _apply(db, work, work_type, data)
    work.work_type = work_type
    db.add(work)
    db.flush()
    new = {"client_id": client.id, "work_type_id": work_type.id, **_snapshot(work)}
    audit_service.record(db, who, "work.created", "work", work.id, new=new)
    return work


def update_work(db: Session, work: Work, data: WorkData, who: Who = "adviser") -> Work:
    _must_be_open(work)
    before = _snapshot(work)
    try:
        with db.no_autoflush:
            _apply(db, work, work.work_type, data)
    except InvalidData:
        db.rollback()
        raise
    after = _snapshot(work)
    changed = [k for k in after if before[k] != after[k]]
    if changed:
        audit_service.record(
            db,
            who,
            "work.updated",
            "work",
            work.id,
            old={k: before[k] for k in changed},
            new={k: after[k] for k in changed},
        )
    db.commit()
    return work


def _must_be_open(work: Work) -> None:
    if work.status != "open":
        raise InvalidData("work_not_open", "status")


def set_item_status(
    db: Session, work: Work, item: RequiredItem, status: ItemStatus, who: Who = "adviser"
) -> list[AlsoNeeded]:
    """Mark one paper. When it arrived, returns where else the same paper is missing, linked clients included:
    an owner's NID serves each of their businesses. The adviser decides if it fits there too: last year's
    bank statement does not answer this year's request."""
    _must_be_open(work)
    if item.status != status:
        audit_service.record(
            db,
            who,
            "item.status",
            "required_item",
            item.id,
            old={"status": item.status},
            new={"status": status},
        )
        item.status = status
        item.received_at = datetime.now(UTC) if status == "received" else None
        if status == "received":
            follow_up_service.paper_arrived(db, work, datetime.now(UTC))
        db.commit()
    if status != "received" or item.paper_id is None:
        return []
    others = link_service.linked_clients(db, db.get_one(Client, work.client_id))
    linked = [c.id for c in others if c.archived_at is None]
    rows = db.execute(
        select(Client, Work, RequiredItem)
        .join(Work, Work.client_id == Client.id)
        .join(RequiredItem, RequiredItem.work_id == Work.id)
        .where(
            Client.id.in_([work.client_id, *linked]),
            Work.id != work.id,
            Work.status == "open",
            RequiredItem.paper_id == item.paper_id,
            RequiredItem.status == "missing",
        )
        .order_by(Client.id != work.client_id, Client.id, Work.id, RequiredItem.position)
    )
    return [AlsoNeeded(c, w, i) for c, w, i in rows]


def missing_items(work: Work) -> list[RequiredItem]:
    return [i for i in work.items if i.status == "missing"]


def close_work(db: Session, work: Work, even_if_missing: bool = False, who: Who = "adviser") -> Work:
    """Only the adviser closes work. Missing papers need a deliberate second yes."""
    _must_be_open(work)
    missing = missing_items(work)
    if missing and not even_if_missing:
        raise InvalidData("papers_missing", "items")
    return _set_status(db, work, "closed", "work.closed", who, {"missing": len(missing)})


def cancel_work(db: Session, work: Work, who: Who = "adviser") -> Work:
    _must_be_open(work)
    return _set_status(db, work, "cancelled", "work.cancelled", who)


def reopen_work(db: Session, work: Work, who: Who = "adviser") -> Work:
    if work.status == "open":
        return work
    _refuse_twin(db, work, work.work_type_id, work.period, work.label)
    follow_up_service.work_reopened(db, work, datetime.now(UTC))
    return _set_status(db, work, "open", "work.reopened", who)


def _set_status(
    db: Session, work: Work, status: str, action: str, who: Who, details: dict[str, Any] | None = None
) -> Work:
    audit_service.record(
        db,
        who,
        action,
        "work",
        work.id,
        old={"status": work.status},
        new={"status": status, **(details or {})},
    )
    work.status = status
    work.closed_at = None if status == "open" else datetime.now(UTC)
    db.commit()
    return work


def list_works(db: Session, client: Client) -> list[Work]:
    """Open works first, nearest target date on top; finished ones after, newest first."""
    works = db.scalars(select(Work).where(Work.client_id == client.id)).unique().all()
    still_open = sorted(
        (w for w in works if w.status == "open"), key=lambda w: (w.target_date or date.max, w.id)
    )
    done = sorted((w for w in works if w.status != "open"), key=lambda w: (w.closed_at, w.id), reverse=True)
    return still_open + done
