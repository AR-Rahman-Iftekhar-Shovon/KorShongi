from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.work import Work


class FollowUp(Base):
    """Chasing one work's missing papers until they arrive (F1, F3). A work has at most one."""

    __tablename__ = "follow_ups"

    id: Mapped[int] = mapped_column(primary_key=True)
    work_id: Mapped[int] = mapped_column(ForeignKey("works.id", ondelete="CASCADE"), unique=True)
    # draft, active, promised, needs_adviser or paused. "Partly received", "ready to check" and "closed" are
    # worked out from the work and its papers, so they can never disagree with them.
    state: Mapped[str] = mapped_column(String(15), index=True)
    # Why the adviser is needed: silent, replied, no_permission or no_contact
    reason: Mapped[str] = mapped_column(String(15), default="")
    # None = as the client or the settings say; the most specific one wins
    sending_mode: Mapped[str | None] = mapped_column(String(20))
    # Copied from the settings at the start, so an approved plan does not change afterwards
    gap_days: Mapped[int] = mapped_column(Integer)
    max_tries: Mapped[int] = mapped_column(Integer)
    tries_used: Mapped[int] = mapped_column(Integer, default=0)
    next_action_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)
    promised_on: Mapped[date | None] = mapped_column(Date)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))  # the plan, by the adviser
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    work: Mapped[Work] = relationship(back_populates="follow_up", lazy="joined")
