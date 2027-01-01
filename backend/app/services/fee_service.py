"""The adviser's own fees (S-03): what was agreed for a work, what came in and what is still due.

Every amount is typed in by the adviser. The app suggests no fee and no discount, works out no tax and
moves no money. Amounts are whole taka.
"""

from dataclasses import dataclass
from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.clock import dhaka_today
from app.models.client import Client
from app.models.payment import Payment
from app.models.work import Work
from app.services import audit_service
from app.services.audit_service import Who
from app.services.errors import InvalidData

Method = Literal["cash", "bkash", "nagad", "bank", "other"]
MAX_TAKA = 100_000_000


class FeeData(BaseModel):
    model_config = ConfigDict(extra="forbid")

    fee: int | None  # None = no fee written down
    discount: int = 0


class PaymentData(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    amount: int
    paid_on: date
    method: Method
    note: str = Field(default="", max_length=200)


@dataclass
class ClientDue:
    client: Client
    works: list[Work]
    due: int


def paid(work: Work) -> int:
    return sum(p.amount for p in work.payments)


def due(work: Work) -> int:
    """What is still to come. Nothing is due without a fee, or for cancelled work."""
    if work.fee is None or work.status == "cancelled":
        return 0
    return work.fee - work.discount - paid(work)


def _lock(db: Session, work: Work) -> None:
    """One change at a time per work, checked against what is saved now. Finished work may still be paid."""
    db.execute(select(Work.id).where(Work.id == work.id).with_for_update())
    db.refresh(work, ["status", "fee", "discount", "payments"])
    if work.status == "cancelled":
        raise InvalidData("work_cancelled", "status")


def set_fee(db: Session, work: Work, data: FeeData, who: Who = "adviser") -> Work:
    _lock(db, work)
    if data.fee is not None and not 0 <= data.fee <= MAX_TAKA:
        raise InvalidData("invalid_amount", "fee")
    if not 0 <= data.discount <= (data.fee or 0):
        raise InvalidData("discount_over_fee", "discount")
    if (data.fee or 0) - data.discount < paid(work):
        raise InvalidData("fee_below_paid", "fee")
    old = {"fee": work.fee, "discount": work.discount}
    new = data.model_dump()
    if old != new:
        work.fee, work.discount = data.fee, data.discount
        audit_service.record(db, who, "work.fee", "work", work.id, old=old, new=new)
    db.commit()
    return work


def add_payment(db: Session, work: Work, data: PaymentData, who: Who = "adviser") -> Work:
    _lock(db, work)
    if work.fee is None:
        raise InvalidData("fee_first", "amount")
    if data.amount <= 0:
        raise InvalidData("invalid_amount", "amount")
    if data.amount > due(work):  # most likely a typing mistake
        raise InvalidData("more_than_due", "amount")
    if data.paid_on > dhaka_today():
        raise InvalidData("future_date", "paid_on")
    payment = Payment(work_id=work.id, **data.model_dump())
    db.add(payment)
    db.flush()
    new = {"work_id": work.id, **data.model_dump(mode="json")}
    audit_service.record(db, who, "payment.added", "payment", payment.id, new=new)
    db.commit()
    db.refresh(work, ["payments"])
    return work


def delete_payment(db: Session, work: Work, payment: Payment, who: Who = "adviser") -> Work:
    """For an entry made by mistake. The audit log keeps what it said."""
    _lock(db, work)
    old = {
        "work_id": work.id,
        "amount": payment.amount,
        "paid_on": payment.paid_on.isoformat(),
        "method": payment.method,
        "note": payment.note,
    }
    audit_service.record(db, who, "payment.deleted", "payment", payment.id, old=old)
    db.delete(payment)
    db.commit()
    db.refresh(work, ["payments"])
    return work


def list_dues(db: Session) -> list[ClientDue]:
    """Clients who still owe, the largest amount first. Archived clients too: archiving settles nothing."""
    works = db.scalars(
        select(Work).where(Work.fee.is_not(None), Work.status != "cancelled").order_by(Work.id)
    ).unique()
    by_client: dict[int, list[Work]] = {}
    for w in works:
        if due(w) > 0:
            by_client.setdefault(w.client_id, []).append(w)
    clients = db.scalars(select(Client).where(Client.id.in_(by_client)))
    rows = [ClientDue(c, by_client[c.id], sum(due(w) for w in by_client[c.id])) for c in clients]
    return sorted(rows, key=lambda r: (-r.due, r.client.name))
