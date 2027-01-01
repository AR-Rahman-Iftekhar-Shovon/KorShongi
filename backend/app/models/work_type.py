from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.paper import Paper


class WorkTypePaper(Base):
    """A paper on the list of a kind of work."""

    __tablename__ = "work_type_papers"
    __table_args__ = (UniqueConstraint("work_type_id", "paper_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    work_type_id: Mapped[int] = mapped_column(ForeignKey("work_types.id", ondelete="CASCADE"), index=True)
    paper_id: Mapped[int] = mapped_column(ForeignKey("papers.id"))
    position: Mapped[int] = mapped_column(Integer, default=0)
    # Usual papers are ticked when a new work starts; the others are offered with the reason below.
    usual: Mapped[bool] = mapped_column(Boolean, default=True)
    when_bn: Mapped[str] = mapped_column(String(200), default="")
    when_en: Mapped[str] = mapped_column(String(200), default="")

    paper: Mapped[Paper] = relationship(lazy="joined")


class WorkType(Base):
    """A kind of work, such as income tax or VAT, with the papers it usually needs. Edited by the adviser."""

    __tablename__ = "work_types"

    id: Mapped[int] = mapped_column(primary_key=True)
    key: Mapped[str | None] = mapped_column(String(50), unique=True)  # set for starter kinds only
    name_bn: Mapped[str] = mapped_column(String(200), default="")
    name_en: Mapped[str] = mapped_column(String(200), default="")
    repeats: Mapped[str] = mapped_column(String(10))
    position: Mapped[int] = mapped_column(Integer, default=0)
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    papers: Mapped[list[WorkTypePaper]] = relationship(
        cascade="all, delete-orphan", order_by=WorkTypePaper.position, lazy="selectin"
    )
