from fastapi import APIRouter, Depends, status
from pydantic import BaseModel

from app.api.deps import DbSession, current_login
from app.api.v1.clients import ExistingClient
from app.services import link_service, work_service

router = APIRouter(
    prefix="/clients/{client_id}/linked", tags=["linked clients"], dependencies=[Depends(current_login)]
)


class LinkIn(BaseModel):
    client_id: int


class LinkedClientOut(BaseModel):
    id: int
    name: str
    business_name: str
    archived: bool
    missing_count: int
    asked_together: bool  # messages go to the same phone or email, so papers are asked for in one


@router.get("", response_model=list[LinkedClientOut])
def list_linked(client: ExistingClient, db: DbSession) -> list[LinkedClientOut]:
    together = {c.id for c in link_service.asked_together(db, client)}
    return [
        LinkedClientOut(
            id=c.id,
            name=c.name,
            business_name=c.business_name,
            archived=c.archived_at is not None,
            missing_count=sum(
                len(work_service.missing_items(w))
                for w in work_service.list_works(db, c)
                if w.status == "open"
            ),
            asked_together=c.id in together,
        )
        for c in link_service.linked_clients(db, client)
    ]


@router.post("", response_model=list[LinkedClientOut])
def link(body: LinkIn, client: ExistingClient, db: DbSession) -> list[LinkedClientOut]:
    link_service.link(db, client, body.client_id)
    return list_linked(client, db)


@router.delete("/{other_id}", status_code=status.HTTP_204_NO_CONTENT)
def unlink(other_id: int, client: ExistingClient, db: DbSession) -> None:
    link_service.unlink(db, client, other_id)
