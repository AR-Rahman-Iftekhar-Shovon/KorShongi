from datetime import date, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict

from app.api.deps import DbSession, current_login
from app.api.v1.clients import ExistingClient
from app.api.v1.work_types import existing_work_type
from app.models.follow_up import FollowUp
from app.models.required_item import RequiredItem
from app.models.work import Work
from app.services import fee_service, follow_up_rules, reminder_text, work_service
from app.services.work_service import ItemStatus, WorkData

router = APIRouter(tags=["works"], dependencies=[Depends(current_login)])


class ItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    paper_id: int | None
    name_bn: str
    name_en: str
    note: str
    status: str
    received_at: datetime | None


class PaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    amount: int
    paid_on: date
    method: str
    note: str


class FollowUpOut(BaseModel):
    status: follow_up_rules.Status
    reason: str  # why the adviser is needed: silent, replied, no_permission, no_contact or ""
    sending_mode: str | None
    gap_days: int
    max_tries: int
    tries_used: int
    next_action_at: datetime | None
    promised_on: date | None


class WorkOut(BaseModel):
    id: int
    client_id: int
    work_type_id: int
    type_name_bn: str
    type_name_en: str
    repeats: str
    period: str
    label: str
    target_date: date | None
    notes: str
    submitted_on: date | None
    reference: str
    status: str
    closed_at: datetime | None
    missing_count: int
    received_count: int
    next_period: str | None  # None when the work does not repeat
    next_period_started: bool
    items: list[ItemOut]
    fee: int | None  # the adviser's own fee, in taka
    discount: int
    paid: int
    due: int
    payments: list[PaymentOut]
    follow_up: FollowUpOut | None


class NewWorkIn(WorkData):
    work_type_id: int


class ItemStatusIn(BaseModel):
    status: ItemStatus


class AlsoNeededOut(BaseModel):
    client_id: int
    client_name: str
    work_id: int
    item_id: int
    type_name_bn: str
    type_name_en: str
    period: str
    label: str


class ItemStatusOut(BaseModel):
    work: WorkOut
    also_needed_in: list[AlsoNeededOut]


class MissingPapersMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    text: str
    missing_count: int
    also_for: list[str]


class CloseIn(BaseModel):
    even_if_missing: bool = False


def follow_up_out(f: FollowUp | None) -> FollowUpOut | None:
    if f is None:
        return None
    return FollowUpOut(
        status=follow_up_rules.status(f),
        reason=f.reason,
        sending_mode=f.sending_mode,
        gap_days=f.gap_days,
        max_tries=f.max_tries,
        tries_used=f.tries_used,
        next_action_at=f.next_action_at,
        promised_on=f.promised_on,
    )


def work_out(w: Work) -> WorkOut:
    return WorkOut(
        id=w.id,
        client_id=w.client_id,
        work_type_id=w.work_type_id,
        type_name_bn=w.work_type.name_bn,
        type_name_en=w.work_type.name_en,
        repeats=w.repeats,
        period=w.period,
        label=w.label,
        target_date=w.target_date,
        notes=w.notes,
        submitted_on=w.submitted_on,
        reference=w.reference,
        status=w.status,
        closed_at=w.closed_at,
        missing_count=len(work_service.missing_items(w)),
        received_count=sum(i.status == "received" for i in w.items),
        next_period=work_service.next_period(w),
        next_period_started=work_service.next_period_started(w),
        items=[ItemOut.model_validate(i) for i in w.items],
        fee=w.fee,
        discount=w.discount,
        paid=fee_service.paid(w),
        due=fee_service.due(w),
        payments=[PaymentOut.model_validate(p) for p in w.payments],
        follow_up=follow_up_out(w.follow_up),
    )


def _existing_work(work_id: int, db: DbSession) -> Work:
    work = db.get(Work, work_id)
    if work is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="work_not_found")
    return work


ExistingWork = Annotated[Work, Depends(_existing_work)]


def _existing_item(item_id: int, work: ExistingWork) -> RequiredItem:
    item = next((i for i in work.items if i.id == item_id), None)
    if item is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="item_not_found")
    return item


@router.get("/clients/{client_id}/works", response_model=list[WorkOut])
def list_works(client: ExistingClient, db: DbSession) -> list[WorkOut]:
    return [work_out(w) for w in work_service.list_works(db, client)]


@router.get("/clients/{client_id}/missing-papers-message", response_model=MissingPapersMessageOut)
def missing_papers_message(client: ExistingClient, db: DbSession) -> MissingPapersMessageOut:
    """Text for the adviser to copy. Nothing is sent."""
    return MissingPapersMessageOut.model_validate(reminder_text.missing_papers_message(db, client))


@router.post("/clients/{client_id}/works", response_model=WorkOut, status_code=status.HTTP_201_CREATED)
def create_work(body: NewWorkIn, client: ExistingClient, db: DbSession) -> WorkOut:
    work_type = existing_work_type(body.work_type_id, db)
    data = WorkData(**body.model_dump(exclude={"work_type_id"}))
    return work_out(work_service.create_work(db, client, work_type, data))


@router.get("/works/{work_id}", response_model=WorkOut)
def get_work(work: ExistingWork) -> WorkOut:
    return work_out(work)


@router.put("/works/{work_id}", response_model=WorkOut)
def update_work(data: WorkData, work: ExistingWork, db: DbSession) -> WorkOut:
    return work_out(work_service.update_work(db, work, data))


@router.put("/works/{work_id}/items/{item_id}/status", response_model=ItemStatusOut)
def set_item_status(
    body: ItemStatusIn,
    work: ExistingWork,
    item: Annotated[RequiredItem, Depends(_existing_item)],
    db: DbSession,
) -> ItemStatusOut:
    also = work_service.set_item_status(db, work, item, body.status)
    return ItemStatusOut(
        work=work_out(work),
        also_needed_in=[
            AlsoNeededOut(
                client_id=a.client.id,
                client_name=a.client.name,
                work_id=a.work.id,
                item_id=a.item.id,
                type_name_bn=a.work.work_type.name_bn,
                type_name_en=a.work.work_type.name_en,
                period=a.work.period,
                label=a.work.label,
            )
            for a in also
        ],
    )


@router.post("/works/{work_id}/close", response_model=WorkOut)
def close_work(body: CloseIn, work: ExistingWork, db: DbSession) -> WorkOut:
    return work_out(work_service.close_work(db, work, body.even_if_missing))


@router.post("/works/{work_id}/cancel", response_model=WorkOut)
def cancel_work(work: ExistingWork, db: DbSession) -> WorkOut:
    return work_out(work_service.cancel_work(db, work))


@router.post("/works/{work_id}/next", response_model=WorkOut, status_code=status.HTTP_201_CREATED)
def start_next_work(work: ExistingWork, db: DbSession) -> WorkOut:
    return work_out(work_service.start_next_work(db, work))


@router.post("/works/{work_id}/reopen", response_model=WorkOut)
def reopen_work(work: ExistingWork, db: DbSession) -> WorkOut:
    return work_out(work_service.reopen_work(db, work))
