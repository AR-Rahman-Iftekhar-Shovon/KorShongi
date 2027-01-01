from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Request, Response
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, ConfigDict, Field

from app.api.deps import DbSession, current_login
from app.services import client_import_service, client_sheet
from app.services.client_import_service import ImportRow
from app.services.errors import InvalidData

router = APIRouter(prefix="/clients/import", tags=["import clients"], dependencies=[Depends(current_login)])


class ColumnOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    heading: str
    field: str | None
    secret: bool


class SheetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    sheets: list[str]
    sheet: str
    columns: list[ColumnOut]
    rows: list[list[str]]


class RowsIn(BaseModel):
    rows: list[ImportRow] = Field(min_length=1, max_length=client_sheet.MAX_ROWS)


class RowCheckOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    type: str
    errors: dict[str, str]
    phones: list[str]
    same_as: str | None
    same_in_list: bool
    shares_with: str | None


class ImportedOut(BaseModel):
    added: int


@router.get("/template")
def template(lang: Literal["bn", "en"] = "bn") -> Response:
    return Response(
        client_sheet.template(lang),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="client-list.xlsx"'},
    )


@router.post("/read", response_model=SheetOut)
async def read_file(
    request: Request, sheet: Annotated[str | None, Query(max_length=100)] = None
) -> client_sheet.Sheet:
    """The file itself is the request body. It is read in memory and not kept."""
    content = bytearray()
    async for chunk in request.stream():
        content += chunk
        if len(content) > client_sheet.MAX_BYTES:
            raise InvalidData("file_too_big", "file")
    return await run_in_threadpool(client_sheet.read_sheet, bytes(content), sheet)


@router.post("/check", response_model=list[RowCheckOut])
def check(body: RowsIn, db: DbSession) -> list[client_import_service.RowCheck]:
    return client_import_service.check_rows(db, body.rows)


@router.post("", response_model=ImportedOut)
def import_clients(body: RowsIn, db: DbSession) -> ImportedOut:
    return ImportedOut(added=client_import_service.import_clients(db, body.rows))
