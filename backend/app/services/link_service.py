"""Linked clients (S-06): one owner's businesses or a family, so the same person is asked once.

Being linked is not enough to share a message. Papers of two clients go into one message only when both
clients' messages already go to the same phone or email, so nobody learns about someone else.
"""

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.client import Client
from app.models.client_group import ClientGroup
from app.services import audit_service
from app.services.audit_service import Who
from app.services.errors import InvalidData


def linked_clients(db: Session, client: Client) -> list[Client]:
    """The others this client is linked with, archived ones included."""
    if client.group_id is None:
        return []
    others = select(Client).where(Client.group_id == client.group_id, Client.id != client.id)
    return list(db.scalars(others.order_by(Client.name, Client.id)))


def receiver(client: Client) -> str | None:
    """Where this client's messages go: the main contact's phone, or email when that is the chosen way."""
    main = next((c for c in client.contacts if c.is_main), None)
    if main is None:
        return None
    return main.email if client.preferred_channel == "email" else main.phone


def same_receiver(a: Client, b: Client) -> bool:
    return receiver(a) is not None and receiver(a) == receiver(b)


def asked_together(db: Session, client: Client) -> list[Client]:
    """Linked clients whose papers belong in the same message as this client's."""
    return [c for c in linked_clients(db, client) if c.archived_at is None and same_receiver(client, c)]


def link(db: Session, client: Client, other_id: int, who: Who = "adviser") -> None:
    """Link two clients. Whoever each was already linked with comes along: a family has one circle."""
    other = db.get(Client, other_id)
    if other is None:
        raise InvalidData("unknown_client", "client_id")
    if other.id == client.id:
        raise InvalidData("same_client", "client_id")
    if client.group_id is not None and client.group_id == other.group_id:
        return
    group_id = client.group_id or other.group_id
    if group_id is None:
        group = ClientGroup()
        db.add(group)
        db.flush()
        group_id = group.id
    elif client.group_id is not None and other.group_id is not None:
        old = other.group_id
        db.execute(update(Client).where(Client.group_id == old).values(group_id=group_id))
        db.delete(db.get_one(ClientGroup, old))
    client.group_id = other.group_id = group_id
    audit_service.record(db, who, "client.linked", "client", client.id, new={"with": other.id})
    db.commit()


def unlink(db: Session, client: Client, other_id: int, who: Who = "adviser") -> None:
    """Take the other client out. The rest stay linked with each other."""
    other = next((c for c in linked_clients(db, client) if c.id == other_id), None)
    if other is None:
        return
    group_id, other.group_id = client.group_id, None
    db.flush()
    if not linked_clients(db, client):
        client.group_id = None
        db.flush()
        db.delete(db.get_one(ClientGroup, group_id))
    audit_service.record(db, who, "client.unlinked", "client", client.id, old={"with": other.id})
    db.commit()
