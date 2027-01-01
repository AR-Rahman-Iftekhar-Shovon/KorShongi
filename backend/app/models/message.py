from datetime import datetime

from sqlalchemy import Column, DateTime, ForeignKey, String, Table, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.follow_up import FollowUp

message_follow_ups = Table(
    "message_follow_ups",
    Base.metadata,
    Column("message_id", ForeignKey("messages.id", ondelete="CASCADE"), primary_key=True),
    Column("follow_up_id", ForeignKey("follow_ups.id", ondelete="CASCADE"), primary_key=True, index=True),
)


class Message(Base):
    """A reminder to a client. One message may ask for several works, and for linked clients too."""

    __tablename__ = "messages"

    id: Mapped[int] = mapped_column(primary_key=True)
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id", ondelete="CASCADE"), index=True)
    channel: Mapped[str] = mapped_column(String(10))
    receiver: Mapped[str] = mapped_column(String(254))  # phone or email, as it was when written
    text: Mapped[str] = mapped_column(Text)
    # pending_approval, approved, sending, sent or cancelled. "sending" is saved before the provider
    # is called: after a crash it means "maybe sent", and it is never sent again by itself.
    status: Mapped[str] = mapped_column(String(20), index=True)
    # One reminder per person per day. Emptied when a message is cancelled before sending.
    once_key: Mapped[str | None] = mapped_column(String(60), unique=True)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))  # None = went by the plan
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    follow_ups: Mapped[list[FollowUp]] = relationship(
        secondary=message_follow_ups, order_by=FollowUp.id, lazy="selectin"
    )
