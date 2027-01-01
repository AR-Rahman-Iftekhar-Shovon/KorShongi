from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text, false, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.crypto import EncryptedString
from app.db.base import Base
from app.models.contact import Contact


class Client(Base):
    """A client of the adviser (C1, C2). Phone numbers and emails belong to its contacts (C3)."""

    __tablename__ = "clients"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200), index=True)
    business_name: Mapped[str] = mapped_column(String(200), default="")
    type: Mapped[str] = mapped_column(String(20))
    address: Mapped[str] = mapped_column(Text, default="")
    tin: Mapped[str | None] = mapped_column(EncryptedString(255))
    bin: Mapped[str | None] = mapped_column(EncryptedString(255))
    language: Mapped[str] = mapped_column(String(2))
    # How reminders go out: whatsapp, email or sms
    preferred_channel: Mapped[str] = mapped_column(String(10))
    # How the client hands papers over: "online", or "office" when they bring them
    papers_by: Mapped[str] = mapped_column(String(10), default="online")
    private_notes: Mapped[str] = mapped_column(Text, default="")
    # None = follow the system setting; the most specific setting wins.
    sending_mode: Mapped[str | None] = mapped_column(String(20))
    # Nothing may be sent until the client has agreed to receive messages.
    message_permission: Mapped[bool] = mapped_column(Boolean, default=False)
    # The adviser paused reminders for this client (F5)
    reminders_paused: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    # Clients with the same group are linked: one owner's businesses, or a family
    group_id: Mapped[int | None] = mapped_column(ForeignKey("client_groups.id"), index=True)
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    contacts: Mapped[list[Contact]] = relationship(
        cascade="all, delete-orphan", order_by=Contact.id, lazy="selectin"
    )
