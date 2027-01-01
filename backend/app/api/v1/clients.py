from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, ConfigDict

from app.api.deps import DbSession, current_login
from app.models.client import Client
from app.services import client_service, original_service
from app.services.client_service import ClientData, ClientType

router = APIRouter(prefix="/clients", tags=["clients"], dependencies=[Depends(current_login)])


class ContactOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    role: str
    phone: str | None
    email: str | None
    is_main: bool


class ClientListItem(BaseModel):
    """List rows carry no TIN, BIN or notes; those load only on the client's own page."""

    id: int
    name: str
    business_name: str
    type: str
    preferred_channel: str
    papers_by: str
    message_permission: bool
    archived: bool
    main_contact: ContactOut | None


class ClientListOut(BaseModel):
    items: list[ClientListItem]
    total: int


class SharedDetailOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    client_id: int
    client_name: str
    value: str


class ClientOut(BaseModel):
    id: int
    name: str
    business_name: str
    type: str
    address: str
    tin: str | None
    bin: str | None
    language: str
    preferred_channel: str
    papers_by: str
    private_notes: str
    sending_mode: str | None
    message_permission: bool
    archived: bool
    originals_held: int
    created_at: datetime
    updated_at: datetime
    contacts: list[ContactOut]
    shared_details: list[SharedDetailOut]


def _list_item(c: Client) -> ClientListItem:
    main = next((p for p in c.contacts if p.is_main), None)
    return ClientListItem(
        id=c.id,
        name=c.name,
        business_name=c.business_name,
        type=c.type,
        preferred_channel=c.preferred_channel,
        papers_by=c.papers_by,
        message_permission=c.message_permission,
        archived=c.archived_at is not None,
        main_contact=ContactOut.model_validate(main) if main else None,
    )


def _full(db: DbSession, c: Client) -> ClientOut:
    return ClientOut(
        id=c.id,
        name=c.name,
        business_name=c.business_name,
        type=c.type,
        address=c.address,
        tin=c.tin,
        bin=c.bin,
        language=c.language,
        preferred_channel=c.preferred_channel,
        papers_by=c.papers_by,
        private_notes=c.private_notes,
        sending_mode=c.sending_mode,
        message_permission=c.message_permission,
        archived=c.archived_at is not None,
        originals_held=original_service.count_held(db, c),
        created_at=c.created_at,
        updated_at=c.updated_at,
        contacts=[ContactOut.model_validate(p) for p in c.contacts],
        shared_details=[SharedDetailOut.model_validate(s) for s in client_service.shared_details(db, c)],
    )


def existing_client(client_id: int, db: DbSession) -> Client:
    client = client_service.get_client(db, client_id)
    if client is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="client_not_found")
    return client


ExistingClient = Annotated[Client, Depends(existing_client)]


@router.get("", response_model=ClientListOut)
def list_clients(
    db: DbSession,
    q: Annotated[str, Query(max_length=200)] = "",
    type: ClientType | None = None,
    archived: bool = False,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> ClientListOut:
    page = client_service.list_clients(db, q, type, archived, limit, offset)
    return ClientListOut(items=[_list_item(c) for c in page.items], total=page.total)


@router.post("", response_model=ClientOut, status_code=status.HTTP_201_CREATED)
def create_client(data: ClientData, db: DbSession) -> ClientOut:
    return _full(db, client_service.create_client(db, data))


@router.get("/{client_id}", response_model=ClientOut)
def get_client(client: ExistingClient, db: DbSession) -> ClientOut:
    return _full(db, client)


@router.put("/{client_id}", response_model=ClientOut)
def update_client(data: ClientData, client: ExistingClient, db: DbSession) -> ClientOut:
    return _full(db, client_service.update_client(db, client, data))


@router.post("/{client_id}/archive", response_model=ClientOut)
def archive_client(client: ExistingClient, db: DbSession) -> ClientOut:
    return _full(db, client_service.set_archived(db, client, True))


@router.post("/{client_id}/restore", response_model=ClientOut)
def restore_client(client: ExistingClient, db: DbSession) -> ClientOut:
    return _full(db, client_service.set_archived(db, client, False))
