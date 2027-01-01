from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Payment(Base):
    """Money the adviser says a client paid them for a work. A note only: no money moves through the app."""

    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(primary_key=True)
    work_id: Mapped[int] = mapped_column(ForeignKey("works.id", ondelete="CASCADE"), index=True)
    amount: Mapped[int] = mapped_column(Integer)  # whole taka
    paid_on: Mapped[date] = mapped_column(Date)
    method: Mapped[str] = mapped_column(String(10))
    note: Mapped[str] = mapped_column(String(200), default="")  # transaction number, who brought it
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
