from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, ConfigDict

from app.api.deps import DbSession, current_login
from app.api.v1.work_types import ExistingWorkType
from app.services import bulk_work_service
from app.services.bulk_work_service import StartManyData
from app.services.work_type_service import Repeats

router = APIRouter(
    prefix="/work-types/{work_type_id}/start-many", tags=["works"], dependencies=[Depends(current_login)]
)


class ClientPlanOut(BaseModel):
    client_id: int
    name: str
    business_name: str
    type: str
    labels: list[str]
    had_before: bool
    other_repeats: str | None


class StartedManyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    works: int
    clients: int
    skipped: int


@router.get("", response_model=list[ClientPlanOut])
def plan_start_many(
    work_type: ExistingWorkType,
    db: DbSession,
    repeats: Repeats,
    period: Annotated[str, Query(max_length=10)] = "",
) -> list[ClientPlanOut]:
    return [
        ClientPlanOut(
            client_id=p.client.id,
            name=p.client.name,
            business_name=p.client.business_name,
            type=p.client.type,
            labels=p.labels,
            had_before=p.had_before,
            other_repeats=p.other_repeats,
        )
        for p in bulk_work_service.plan_for_all(db, work_type, repeats, period)
    ]


@router.post("", response_model=StartedManyOut, status_code=status.HTTP_201_CREATED)
def start_many(data: StartManyData, work_type: ExistingWorkType, db: DbSession) -> StartedManyOut:
    return StartedManyOut.model_validate(bulk_work_service.start_many(db, work_type, data))
