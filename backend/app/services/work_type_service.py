"""Kinds of work and the papers they usually need. The adviser owns these lists; the app gives a start."""

from datetime import UTC, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.paper import Paper
from app.models.work_type import WorkType, WorkTypePaper
from app.services import audit_service
from app.services.audit_service import Who
from app.services.errors import InvalidData

Repeats = Literal["once", "monthly", "quarterly", "yearly"]


class TypePaperData(BaseModel):
    """Either an existing paper (paper_id) or a new one by name. Both together rename the existing paper."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    paper_id: int | None = None
    name_bn: str = Field(default="", max_length=200)
    name_en: str = Field(default="", max_length=200)
    usual: bool = True
    when_bn: str = Field(default="", max_length=200)
    when_en: str = Field(default="", max_length=200)


class WorkTypeData(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name_bn: str = Field(default="", max_length=200)
    name_en: str = Field(default="", max_length=200)
    repeats: Repeats = "once"
    papers: list[TypePaperData] = Field(default_factory=list, max_length=60)


def find_or_add_paper(db: Session, name_bn: str, name_en: str) -> Paper:
    """Reuse a paper with the same name, so 'Bank statement' stays one paper across all kinds of work."""
    same = []
    if name_bn:
        same.append(Paper.name_bn == name_bn)
    if name_en:
        same.append(func.lower(Paper.name_en) == name_en.lower())
    paper = db.scalar(select(Paper).where(or_(*same)).order_by(Paper.id).limit(1))
    if paper is None:
        paper = Paper(name_bn=name_bn, name_en=name_en)
        db.add(paper)
        db.flush()
    return paper


def _rename_paper(db: Session, paper: Paper, name_bn: str, name_en: str, field: str, who: Who) -> None:
    """Papers are shared, so the new name shows in every kind of work. Started works keep the old one."""
    old = {"name_bn": paper.name_bn, "name_en": paper.name_en}
    new = {"name_bn": name_bn, "name_en": name_en}
    if old == new:
        return
    same = []
    if name_bn:
        same.append(Paper.name_bn == name_bn)
    if name_en:
        same.append(func.lower(Paper.name_en) == name_en.lower())
    if db.scalar(select(Paper.id).where(or_(*same), Paper.id != paper.id).limit(1)) is not None:
        raise InvalidData("paper_name_taken", field)
    paper.name_bn, paper.name_en = name_bn, name_en
    audit_service.record(db, who, "paper.renamed", "paper", paper.id, old=old, new=new)


def _snapshot(t: WorkType) -> dict[str, Any]:
    return {
        "name_bn": t.name_bn,
        "name_en": t.name_en,
        "repeats": t.repeats,
        "papers": [[p.paper.name_bn or p.paper.name_en, p.usual] for p in t.papers],
    }


def save_work_type(
    db: Session, work_type: WorkType | None, data: WorkTypeData, who: Who = "adviser"
) -> WorkType:
    """Add a kind of work (work_type None) or change one. Works already started keep their own papers."""
    if not (data.name_bn or data.name_en):
        raise InvalidData("name_required", "name_bn")
    papers: list[Paper] = []
    try:
        for i, p in enumerate(data.papers):
            if p.paper_id is not None:
                paper = db.get(Paper, p.paper_id)
                if paper is None:
                    raise InvalidData("unknown_paper", f"papers.{i}.paper_id")
                if p.name_bn or p.name_en:
                    _rename_paper(db, paper, p.name_bn, p.name_en, f"papers.{i}.name_bn", who)
            elif p.name_bn or p.name_en:
                paper = find_or_add_paper(db, p.name_bn, p.name_en)
            else:
                raise InvalidData("name_required", f"papers.{i}.name_bn")
            if paper in papers:
                raise InvalidData("duplicate_paper", f"papers.{i}.name_bn")
            papers.append(paper)
    except InvalidData:
        db.rollback()
        raise

    old = _snapshot(work_type) if work_type else None
    if work_type is None:
        last = db.scalar(select(func.max(WorkType.position))) or 0
        work_type = WorkType(position=last + 1)
        db.add(work_type)
    work_type.name_bn, work_type.name_en, work_type.repeats = data.name_bn, data.name_en, data.repeats
    existing = {p.paper_id: p for p in work_type.papers}
    rows = []
    for i, (paper, p) in enumerate(zip(papers, data.papers, strict=True)):
        row = existing.get(paper.id) or WorkTypePaper(paper=paper)
        row.position, row.usual, row.when_bn, row.when_en = i, p.usual, p.when_bn, p.when_en
        rows.append(row)
    work_type.papers = rows
    db.flush()
    new = _snapshot(work_type)
    if old != new:
        action = "work_type.updated" if old else "work_type.created"
        audit_service.record(db, who, action, "work_type", work_type.id, old=old, new=new)
    db.commit()
    return work_type


def set_work_type_archived(
    db: Session, work_type: WorkType, archived: bool, who: Who = "adviser"
) -> WorkType:
    """Archived kinds are not offered for new works; existing works keep them."""
    if (work_type.archived_at is not None) != archived:
        work_type.archived_at = datetime.now(UTC) if archived else None
        action = "work_type.archived" if archived else "work_type.restored"
        audit_service.record(db, who, action, "work_type", work_type.id)
        db.commit()
    return work_type


def list_work_types(db: Session, archived: bool = False) -> list[WorkType]:
    check = WorkType.archived_at.is_not(None) if archived else WorkType.archived_at.is_(None)
    return list(db.scalars(select(WorkType).where(check).order_by(WorkType.position, WorkType.id)))


def list_papers(db: Session) -> list[Paper]:
    return list(db.scalars(select(Paper).order_by(Paper.name_bn, Paper.name_en)))
