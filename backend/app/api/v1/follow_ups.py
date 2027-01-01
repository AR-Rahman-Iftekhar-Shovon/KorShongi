from datetime import UTC, date, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict

from app.api.deps import DbSession, current_login
from app.api.v1.works import ExistingWork, FollowUpOut, WorkOut, follow_up_out, work_out
from app.core.clock import dhaka_today
from app.core.config import get_settings
from app.models.follow_up import FollowUp
from app.services import follow_up_service, reminder_service
from app.services.follow_up_rules import Priority
from app.services.follow_up_service import FollowUpData, PlanData

router = APIRouter(tags=["follow-ups"], dependencies=[Depends(current_login)])


class PaperName(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name_bn: str
    name_en: str


class BoardRowOut(BaseModel):
    client_id: int
    client_name: str
    channel: str
    work_id: int
    type_name_bn: str
    type_name_en: str
    period: str
    label: str
    target_date: date | None
    missing: list[PaperName]
    priority: Priority
    follow_up: FollowUpOut | None  # None = papers are missing and nobody is chasing them


class PreviewOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    text: str
    channel: str
    receiver: str | None
    allowed: bool


class PromiseIn(BaseModel):
    promised_on: date


class SendingOut(BaseModel):
    stopped: bool
    connected: bool  # False = reminders are planned but nothing can leave the app yet
    sending_mode: str
    gap_days: int
    max_tries: int


class StoppedIn(BaseModel):
    stopped: bool


def _existing_follow_up(work: ExistingWork) -> FollowUp:
    if work.follow_up is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="follow_up_not_found")
    return work.follow_up


ExistingFollowUp = Annotated[FollowUp, Depends(_existing_follow_up)]


def _sending(db: DbSession) -> SendingOut:
    s = follow_up_service.get_settings(db)
    return SendingOut(
        stopped=s.stopped,
        connected=get_settings().outbound_sending_enabled,
        sending_mode=s.sending_mode,
        gap_days=s.gap_days,
        max_tries=s.max_tries,
    )


@router.get("/sending", response_model=SendingOut)
def get_sending(db: DbSession) -> SendingOut:
    return _sending(db)


@router.put("/sending", response_model=SendingOut)
def set_sending(body: StoppedIn, db: DbSession) -> SendingOut:
    """ "Stop all sending", and turning it on again."""
    follow_up_service.set_stopped(db, body.stopped)
    return _sending(db)


@router.get("/follow-ups", response_model=list[BoardRowOut])
def list_follow_ups(db: DbSession) -> list[BoardRowOut]:
    return [
        BoardRowOut(
            client_id=r.client.id,
            client_name=r.client.name,
            channel=r.client.preferred_channel,
            work_id=r.work.id,
            type_name_bn=r.work.work_type.name_bn,
            type_name_en=r.work.work_type.name_en,
            period=r.work.period,
            label=r.work.label,
            target_date=r.work.target_date,
            missing=[PaperName.model_validate(i) for i in r.work.items if i.status == "missing"],
            priority=r.priority,
            follow_up=follow_up_out(r.work.follow_up),
        )
        for r in follow_up_service.board(db, dhaka_today())
    ]


@router.get("/works/{work_id}/follow-up/preview", response_model=PreviewOut)
def preview(work: ExistingWork, db: DbSession) -> PreviewOut:
    return PreviewOut.model_validate(reminder_service.preview(db, work))


@router.post("/works/{work_id}/follow-up", response_model=WorkOut, status_code=status.HTTP_201_CREATED)
def start(data: FollowUpData, work: ExistingWork, db: DbSession) -> WorkOut:
    """The adviser has read the preview, so starting it also approves the plan."""
    now = datetime.now(UTC)
    f = follow_up_service.start(db, work, data, now)
    if f.state == "draft":
        follow_up_service.approve_plan(db, f, now)
    return work_out(work)


@router.put("/works/{work_id}/follow-up", response_model=WorkOut)
def change_plan(data: PlanData, work: ExistingWork, f: ExistingFollowUp, db: DbSession) -> WorkOut:
    follow_up_service.change_plan(db, f, data)
    return work_out(work)


@router.post("/works/{work_id}/follow-up/pause", response_model=WorkOut)
def pause(work: ExistingWork, f: ExistingFollowUp, db: DbSession) -> WorkOut:
    follow_up_service.pause(db, f)
    return work_out(work)


@router.post("/works/{work_id}/follow-up/resume", response_model=WorkOut)
def resume(work: ExistingWork, f: ExistingFollowUp, db: DbSession) -> WorkOut:
    follow_up_service.resume(db, f, datetime.now(UTC))
    return work_out(work)


@router.post("/works/{work_id}/follow-up/promise", response_model=WorkOut)
def promise(body: PromiseIn, work: ExistingWork, f: ExistingFollowUp, db: DbSession) -> WorkOut:
    follow_up_service.promise(db, f, body.promised_on, datetime.now(UTC))
    return work_out(work)
