from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class RequiredItem(Base):
    """A paper one work is waiting for. Names are copied, so later list edits don't change it."""

    __tablename__ = "required_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    work_id: Mapped[int] = mapped_column(ForeignKey("works.id", ondelete="CASCADE"), index=True)
    paper_id: Mapped[int | None] = mapped_column(ForeignKey("papers.id"), index=True)
    position: Mapped[int] = mapped_column(Integer, default=0)
    name_bn: Mapped[str] = mapped_column(String(200), default="")
    name_en: Mapped[str] = mapped_column(String(200), default="")
    note: Mapped[str] = mapped_column(String(200), default="")  # e.g. which bank
    # "received" means it arrived, never that it was checked (see the document lifecycle)
    status: Mapped[str] = mapped_column(String(12), default="missing")
    received_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
