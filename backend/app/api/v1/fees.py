from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.api.deps import DbSession, current_login
from app.api.v1.works import ExistingWork, WorkOut, work_out
from app.models.payment import Payment
from app.services import fee_service
from app.services.fee_service import FeeData, PaymentData

router = APIRouter(tags=["fees"], dependencies=[Depends(current_login)])


class WorkDueOut(BaseModel):
    work_id: int
    type_name_bn: str
    type_name_en: str
    period: str
    label: str
    due: int


class ClientDueOut(BaseModel):
    client_id: int
    name: str
    business_name: str
    archived: bool
    due: int
    works: list[WorkDueOut]


def _existing_payment(payment_id: int, work: ExistingWork) -> Payment:
    payment = next((p for p in work.payments if p.id == payment_id), None)
    if payment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="payment_not_found")
    return payment


@router.put("/works/{work_id}/fee", response_model=WorkOut)
def set_fee(data: FeeData, work: ExistingWork, db: DbSession) -> WorkOut:
    return work_out(fee_service.set_fee(db, work, data))


@router.post("/works/{work_id}/payments", response_model=WorkOut, status_code=status.HTTP_201_CREATED)
def add_payment(data: PaymentData, work: ExistingWork, db: DbSession) -> WorkOut:
    return work_out(fee_service.add_payment(db, work, data))


@router.delete("/works/{work_id}/payments/{payment_id}", response_model=WorkOut)
def delete_payment(
    work: ExistingWork, payment: Annotated[Payment, Depends(_existing_payment)], db: DbSession
) -> WorkOut:
    return work_out(fee_service.delete_payment(db, work, payment))


@router.get("/dues", response_model=list[ClientDueOut])
def list_dues(db: DbSession) -> list[ClientDueOut]:
    return [
        ClientDueOut(
            client_id=row.client.id,
            name=row.client.name,
            business_name=row.client.business_name,
            archived=row.client.archived_at is not None,
            due=row.due,
            works=[
                WorkDueOut(
                    work_id=w.id,
                    type_name_bn=w.work_type.name_bn,
                    type_name_en=w.work_type.name_en,
                    period=w.period,
                    label=w.label,
                    due=fee_service.due(w),
                )
                for w in row.works
            ],
        )
        for row in fee_service.list_dues(db)
    ]
