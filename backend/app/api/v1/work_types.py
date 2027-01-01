from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict

from app.api.deps import DbSession, current_login
from app.models.work_type import WorkType
from app.services import work_type_service
from app.services.work_type_service import WorkTypeData

router = APIRouter(tags=["work types"], dependencies=[Depends(current_login)])


class PaperOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name_bn: str
    name_en: str


class TypePaperOut(BaseModel):
    paper_id: int
    name_bn: str
    name_en: str
    usual: bool
    when_bn: str
    when_en: str


class WorkTypeOut(BaseModel):
    id: int
    name_bn: str
    name_en: str
    repeats: str
    archived: bool
    papers: list[TypePaperOut]


def _out(t: WorkType) -> WorkTypeOut:
    return WorkTypeOut(
        id=t.id,
        name_bn=t.name_bn,
        name_en=t.name_en,
        repeats=t.repeats,
        archived=t.archived_at is not None,
        papers=[
            TypePaperOut(
                paper_id=p.paper_id,
                name_bn=p.paper.name_bn,
                name_en=p.paper.name_en,
                usual=p.usual,
                when_bn=p.when_bn,
                when_en=p.when_en,
            )
            for p in t.papers
        ],
    )


def existing_work_type(work_type_id: int, db: DbSession) -> WorkType:
    work_type = db.get(WorkType, work_type_id)
    if work_type is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="work_type_not_found")
    return work_type


ExistingWorkType = Annotated[WorkType, Depends(existing_work_type)]


@router.get("/papers", response_model=list[PaperOut])
def list_papers(db: DbSession) -> list[PaperOut]:
    return [PaperOut.model_validate(p) for p in work_type_service.list_papers(db)]


@router.get("/work-types", response_model=list[WorkTypeOut])
def list_work_types(db: DbSession, archived: bool = False) -> list[WorkTypeOut]:
    return [_out(t) for t in work_type_service.list_work_types(db, archived)]


@router.post("/work-types", response_model=WorkTypeOut, status_code=status.HTTP_201_CREATED)
def create_work_type(data: WorkTypeData, db: DbSession) -> WorkTypeOut:
    return _out(work_type_service.save_work_type(db, None, data))


@router.get("/work-types/{work_type_id}", response_model=WorkTypeOut)
def get_work_type(work_type: ExistingWorkType) -> WorkTypeOut:
    return _out(work_type)


@router.put("/work-types/{work_type_id}", response_model=WorkTypeOut)
def update_work_type(data: WorkTypeData, work_type: ExistingWorkType, db: DbSession) -> WorkTypeOut:
    return _out(work_type_service.save_work_type(db, work_type, data))


@router.post("/work-types/{work_type_id}/archive", response_model=WorkTypeOut)
def archive_work_type(work_type: ExistingWorkType, db: DbSession) -> WorkTypeOut:
    return _out(work_type_service.set_work_type_archived(db, work_type, True))


@router.post("/work-types/{work_type_id}/restore", response_model=WorkTypeOut)
def restore_work_type(work_type: ExistingWorkType, db: DbSession) -> WorkTypeOut:
    return _out(work_type_service.set_work_type_archived(db, work_type, False))
