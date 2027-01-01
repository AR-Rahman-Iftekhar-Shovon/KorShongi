"""Client records (C1-C3). API routes, the import and later the AI tools all go through here."""

import re
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import exists, func, or_, select
from sqlalchemy.orm import Session

from app.models.client import Client
from app.models.contact import Contact
from app.services import audit_service
from app.services.audit_service import Who
from app.services.contact_details import normalize_bin, normalize_email, normalize_phone, normalize_tin
from app.services.errors import InvalidData

ClientType = Literal["individual", "proprietorship", "partnership", "company", "other"]
SendingMode = Literal["approve_each", "approve_once", "automatic"]
# Every client gets reminders. Who is not online brings papers to the office and gets an SMS,
# or a relative gets the message (C-21).
ContactWay = Literal["whatsapp", "email", "sms"]
PapersBy = Literal["online", "office"]


class ContactData(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    id: int | None = None  # set when editing an existing contact
    name: str = Field(default="", max_length=200)
    role: str = Field(default="", max_length=100)
    phone: str = Field(default="", max_length=40)
    email: str = Field(default="", max_length=254)
    is_main: bool = False


class ClientData(BaseModel):
    """Everything the client form saves. Unknown fields are refused: there is no place for NBR passwords."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(max_length=200)
    business_name: str = Field(default="", max_length=200)
    type: ClientType = "individual"
    address: str = Field(default="", max_length=1000)
    tin: str = Field(default="", max_length=40)
    bin: str = Field(default="", max_length=40)
    language: Literal["bn", "en"] = "bn"
    preferred_channel: ContactWay = "whatsapp"
    papers_by: PapersBy = "online"
    private_notes: str = Field(default="", max_length=10_000)
    sending_mode: SendingMode | None = None
    message_permission: bool = False
    contacts: list[ContactData] = Field(default_factory=list, max_length=20)


@dataclass
class ClientPage:
    items: list[Client]
    total: int


@dataclass
class SharedDetail:
    """A phone or email that another client also uses."""

    client_id: int
    client_name: str
    value: str


def _clean(normalize: Callable[[str], str], raw: str, field: str) -> str | None:
    if not raw:
        return None
    try:
        return normalize(raw)
    except ValueError as e:
        raise InvalidData(str(e), field) from None


def _check_receiver(contacts: list[Contact], channel: ContactWay) -> None:
    """Reminders go to the main contact, who may be a relative. They need a number or email to go to."""
    need = "email" if channel == "email" else "phone"
    i = next((i for i, c in enumerate(contacts) if c.is_main), None)
    if i is None or getattr(contacts[i], need) is None:
        raise InvalidData(f"receiver_needs_{need}", "contacts" if i is None else f"contacts.{i}.{need}")


def _apply(client: Client, data: ClientData) -> None:
    if not data.name:
        raise InvalidData("name_required", "name")
    tin = _clean(normalize_tin, data.tin, "tin")
    bin_ = _clean(normalize_bin, data.bin, "bin")

    existing = {c.id: c for c in client.contacts}
    seen: set[int] = set()
    contacts: list[Contact] = []
    for i, c in enumerate(data.contacts):
        if c.id is None:
            contact = Contact()
        elif c.id in existing and c.id not in seen:
            contact = existing[c.id]
            seen.add(c.id)
        else:
            raise InvalidData("unknown_contact", f"contacts.{i}.id")
        contact.phone = _clean(normalize_phone, c.phone, f"contacts.{i}.phone")
        contact.email = _clean(normalize_email, c.email, f"contacts.{i}.email")
        # A name alone is enough: not everyone has a phone of their own.
        if contact.phone is None and contact.email is None and not c.name:
            raise InvalidData("contact_needs_name", f"contacts.{i}.name")
        contact.name = c.name or data.name
        contact.role = c.role
        contact.is_main = c.is_main
        contacts.append(contact)
    mains = sum(c.is_main for c in contacts)
    if mains > 1:
        raise InvalidData("only_one_main_contact", "contacts")
    if contacts and mains == 0:
        contacts[0].is_main = True
    if data.message_permission:
        _check_receiver(contacts, data.preferred_channel)

    for field in (
        "name",
        "business_name",
        "type",
        "address",
        "language",
        "preferred_channel",
        "papers_by",
        "private_notes",
        "sending_mode",
        "message_permission",
    ):
        setattr(client, field, getattr(data, field))
    client.tin = tin
    client.bin = bin_
    client.contacts = contacts


def _mask(value: str | None) -> str | None:
    return None if value is None else "*" * (len(value) - 4) + value[-4:]


def _snapshot(client: Client) -> dict[str, Any]:
    return {
        "name": client.name,
        "business_name": client.business_name,
        "type": client.type,
        "address": client.address,
        "tin": _mask(client.tin),
        "bin": _mask(client.bin),
        "language": client.language,
        "preferred_channel": client.preferred_channel,
        "papers_by": client.papers_by,
        "private_notes": client.private_notes,
        "sending_mode": client.sending_mode,
        "message_permission": client.message_permission,
        "contacts": [
            {"name": c.name, "role": c.role, "phone": c.phone, "email": c.email, "is_main": c.is_main}
            for c in client.contacts
        ],
    }


def create_client(db: Session, data: ClientData, who: Who = "adviser") -> Client:
    return create_clients(db, [data], who)[0]


def create_clients(db: Session, rows: list[ClientData], who: Who = "adviser") -> list[Client]:
    """Add them all in one go, or none when one is refused."""
    clients = []
    for data in rows:
        client = Client()
        _apply(client, data)
        clients.append(client)
    db.add_all(clients)
    db.flush()
    for client in clients:
        audit_service.record(db, who, "client.created", "client", client.id, new=_snapshot(client))
    db.commit()
    return clients


def get_client(db: Session, client_id: int) -> Client | None:
    return db.get(Client, client_id)


def update_client(db: Session, client: Client, data: ClientData, who: Who = "adviser") -> Client:
    before, old_tin, old_bin = _snapshot(client), client.tin, client.bin
    try:
        _apply(client, data)
    except InvalidData:
        db.rollback()  # drop half-applied contact edits
        raise
    after = _snapshot(client)
    changed = {k for k in after if before[k] != after[k]}
    # Two different numbers can share a mask, so compare the real values.
    changed |= {k for k, old in (("tin", old_tin), ("bin", old_bin)) if old != getattr(client, k)}
    if changed:
        audit_service.record(
            db,
            who,
            "client.updated",
            "client",
            client.id,
            old={k: before[k] for k in changed},
            new={k: after[k] for k in changed},
        )
    db.commit()
    return client


def set_archived(db: Session, client: Client, archived: bool, who: Who = "adviser") -> Client:
    """Archiving hides a client and keeps the history; it can always be undone."""
    if (client.archived_at is not None) != archived:
        client.archived_at = datetime.now(UTC) if archived else None
        action = "client.archived" if archived else "client.restored"
        audit_service.record(db, who, action, "client", client.id)
        db.commit()
    return client


def _matches(q: str) -> Any:
    text = q.strip()
    contact_checks = [
        Contact.name.icontains(text, autoescape=True),
        Contact.email.icontains(text, autoescape=True),
    ]
    digits = re.sub(r"[\s\-()+.]", "", text.translate(str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")))
    if len(digits) >= 3 and digits.isdigit():
        # Stored as +8801..., usually typed as 01...
        contact_checks.append(Contact.phone.contains(digits.removeprefix("0")))
    return or_(
        Client.name.icontains(text, autoescape=True),
        Client.business_name.icontains(text, autoescape=True),
        exists().where(Contact.client_id == Client.id, or_(*contact_checks)),
    )


def list_clients(
    db: Session,
    q: str = "",
    client_type: ClientType | None = None,
    archived: bool = False,
    limit: int = 50,
    offset: int = 0,
) -> ClientPage:
    where = [Client.archived_at.is_not(None) if archived else Client.archived_at.is_(None)]
    if client_type:
        where.append(Client.type == client_type)
    if q.strip():
        where.append(_matches(q))
    total = db.scalar(select(func.count()).select_from(Client).where(*where)) or 0
    items = db.scalars(
        select(Client).where(*where).order_by(func.lower(Client.name), Client.id).limit(limit).offset(offset)
    )
    return ClientPage(items=list(items), total=total)


def shared_details(db: Session, client: Client) -> list[SharedDetail]:
    """Phones and emails also used by another client. Allowed, but the adviser should know: messages from
    them cannot be matched automatically and will go to "Needs review"."""
    phones = {c.phone for c in client.contacts if c.phone}
    emails = {c.email for c in client.contacts if c.email}
    rows = db.execute(
        select(Client.id, Client.name, Contact.phone, Contact.email)
        .join(Contact, Contact.client_id == Client.id)
        .where(Client.id != client.id, or_(Contact.phone.in_(phones), Contact.email.in_(emails)))
        .order_by(Client.id, Contact.id)
    )
    found: dict[tuple[int, str], SharedDetail] = {}
    for client_id, name, phone, email in rows:
        for value in (phone if phone in phones else None, email if email in emails else None):
            if value:
                found[(client_id, value)] = SharedDetail(client_id, name, value)
    return list(found.values())
