from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.required_item import RequiredItem
from app.models.work_type import WorkType


class Work(Base):
    """One piece of work for a client, such as "Income tax 2026-27", with its own papers (decision C-18)."""

    __tablename__ = "works"

    id: Mapped[int] = mapped_column(primary_key=True)
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id", ondelete="CASCADE"), index=True)
    work_type_id: Mapped[int] = mapped_column(ForeignKey("work_types.id"))
    repeats: Mapped[str] = mapped_column(String(10))
    # "2026-27" yearly, "2026-Q4" quarterly, "2026-12" monthly, "" when it happens once
    period: Mapped[str] = mapped_column(String(10), default="")
    # Tells apart two works of one kind, e.g. trade licences of two shops
    label: Mapped[str] = mapped_column(String(200), default="")
    # The adviser's own date. The app never fills in a legal deadline.
    target_date: Mapped[date | None] = mapped_column(Date)
    notes: Mapped[str] = mapped_column(Text, default="")
    # Filled in by the adviser after filing: when, and the receipt or acknowledgement number
    submitted_on: Mapped[date | None] = mapped_column(Date)
    reference: Mapped[str] = mapped_column(String(100), default="")
    status: Mapped[str] = mapped_column(String(10), default="open", index=True)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    work_type: Mapped[WorkType] = relationship(lazy="joined")
    items: Mapped[list[RequiredItem]] = relationship(
        cascade="all, delete-orphan", order_by=RequiredItem.position, lazy="selectin"
    )
