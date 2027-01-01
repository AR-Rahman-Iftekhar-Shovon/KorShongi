from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict

from app.api.deps import DbSession, current_login
from app.api.v1.clients import ExistingClient
from app.models.original_paper import OriginalPaper
from app.services import original_service
from app.services.original_service import OriginalData, ReturnData

router = APIRouter(tags=["original papers"], dependencies=[Depends(current_login)])


class OriginalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    note: str
    received_on: date
    returned_on: date | None
    returned_to: str


def _existing_original(original_id: int, db: DbSession) -> OriginalPaper:
    paper = db.get(OriginalPaper, original_id)
    if paper is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="original_not_found")
    return paper


ExistingOriginal = Annotated[OriginalPaper, Depends(_existing_original)]


@router.get("/clients/{client_id}/originals", response_model=list[OriginalOut])
def list_originals(client: ExistingClient, db: DbSession) -> list[OriginalPaper]:
    return original_service.list_originals(db, client)


@router.post(
    "/clients/{client_id}/originals", response_model=OriginalOut, status_code=status.HTTP_201_CREATED
)
def add_original(data: OriginalData, client: ExistingClient, db: DbSession) -> OriginalPaper:
    return original_service.save_original(db, client.id, None, data)


@router.post("/clients/{client_id}/originals/return", response_model=list[OriginalOut])
def return_originals(data: ReturnData, client: ExistingClient, db: DbSession) -> list[OriginalPaper]:
    original_service.return_originals(db, client, data)
    return original_service.list_originals(db, client)


@router.put("/originals/{original_id}", response_model=OriginalOut)
def update_original(data: OriginalData, paper: ExistingOriginal, db: DbSession) -> OriginalPaper:
    return original_service.save_original(db, paper.client_id, paper, data)


@router.post("/originals/{original_id}/undo-return", response_model=OriginalOut)
def undo_return(paper: ExistingOriginal, db: DbSession) -> OriginalPaper:
    return original_service.undo_return(db, paper)


@router.delete("/originals/{original_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_original(paper: ExistingOriginal, db: DbSession) -> None:
    original_service.delete_original(db, paper)
