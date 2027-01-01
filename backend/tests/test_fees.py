from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.clock import dhaka_today
from app.main import create_app
from app.models.audit_log import AuditLog
from app.models.work_type import WorkType
from app.services import client_service, fee_service, reminder_text, starter_lists, work_service
from app.services.client_service import ClientData
from app.services.errors import InvalidData
from app.services.fee_service import FeeData, PaymentData
from app.services.work_service import WorkData
from tests.conftest import requires_db

DAY = date(2026, 12, 10)


@pytest.fixture
def work_type(db):
    starter_lists.add_starter_lists(db)
    return db.scalars(select(WorkType).where(WorkType.key == "land_tax")).unique().one()


@pytest.fixture
def client(db):
    return client_service.create_client(db, ClientData(name="Rahim Traders"))


@pytest.fixture
def work(db, client, work_type):
    return start(db, client, work_type)


def start(db, client, work_type, period="2026-27"):
    return work_service.create_work(db, client, work_type, WorkData(period=period))


def fee(db, work, amount, discount=0):
    return fee_service.set_fee(db, work, FeeData(fee=amount, discount=discount))


def pay(db, work, amount, day=DAY, method="cash"):
    return fee_service.add_payment(db, work, PaymentData(amount=amount, paid_on=day, method=method))


def code(call, *args, **kw):
    with pytest.raises(InvalidData) as e:
        call(*args, **kw)
    return e.value.code


@requires_db
def test_due_is_the_fee_less_discount_and_payments(db, work):
    assert work.fee is None and fee_service.due(work) == 0  # a fee is optional
    fee(db, work, 5000, 500)
    pay(db, work, 2000)
    assert (fee_service.paid(work), fee_service.due(work)) == (2000, 2500)
    pay(db, work, 2500, method="bkash")
    assert fee_service.due(work) == 0


@requires_db
def test_amounts_that_cannot_be_right_are_refused(db, work):
    assert code(pay, db, work, 100) == "fee_first"
    assert code(fee, db, work, -1) == "invalid_amount"
    assert code(fee, db, work, fee_service.MAX_TAKA + 1) == "invalid_amount"
    assert code(fee, db, work, 1000, 1001) == "discount_over_fee"
    assert code(fee, db, work, 1000, -1) == "discount_over_fee"
    assert code(fee, db, work, None, 10) == "discount_over_fee"
    fee(db, work, 1000)
    assert code(pay, db, work, 0) == "invalid_amount"
    assert code(pay, db, work, 1001) == "more_than_due"
    assert code(pay, db, work, 10, dhaka_today() + timedelta(days=1)) == "future_date"
    pay(db, work, 600)
    assert code(fee, db, work, 599) == "fee_below_paid"
    assert code(fee, db, work, 1000, 401) == "fee_below_paid"
    assert code(fee, db, work, None) == "fee_below_paid"
    assert fee_service.due(work) == 400


@requires_db
def test_finished_work_can_still_be_paid_but_cancelled_work_owes_nothing(db, work):
    fee(db, work, 1000)
    work_service.close_work(db, work, even_if_missing=True)
    pay(db, work, 300)
    assert fee_service.due(work) == 700
    work_service.reopen_work(db, work)
    work_service.cancel_work(db, work)
    assert fee_service.due(work) == 0 and fee_service.list_dues(db) == []
    assert code(pay, db, work, 100) == "work_cancelled" and code(fee, db, work, 300) == "work_cancelled"


@requires_db
def test_next_period_starts_without_a_fee(db, work):
    fee(db, work, 1000)
    assert work_service.start_next_work(db, work).fee is None  # the adviser agrees it again


@requires_db
def test_dues_list_adds_up_each_client_and_keeps_archived_ones(db, client, work, work_type):
    older = start(db, client, work_type, "2025-26")
    fee(db, work, 1000)
    fee(db, older, 500)
    pay(db, older, 200)
    karim = client_service.create_client(db, ClientData(name="Karim Store"))
    fee(db, start(db, karim, work_type), 5000)
    settled = client_service.create_client(db, ClientData(name="Settled"))
    paid_up = fee(db, start(db, settled, work_type), 100)
    pay(db, paid_up, 100)
    client_service.set_archived(db, client, True)
    rows = fee_service.list_dues(db)
    assert [(r.client.name, r.due, len(r.works)) for r in rows] == [
        ("Karim Store", 5000, 1),
        ("Rahim Traders", 1300, 2),
    ]


@requires_db
def test_fees_never_reach_the_message_to_the_client(db, client, work):
    before = reminder_text.missing_papers_message(db, client).text
    fee(db, work, 7777)
    assert reminder_text.missing_papers_message(db, client).text == before


@requires_db
def test_every_change_is_in_the_log(db, work):
    fee(db, work, 1000)
    fee(db, work, 1000)  # nothing changed, nothing logged
    pay(db, work, 300)
    fee_service.delete_payment(db, work, work.payments[0])
    assert work.payments == [] and fee_service.due(work) == 1000
    log = db.scalars(
        select(AuditLog)
        .where(AuditLog.action.in_(["work.fee", "payment.added", "payment.deleted"]))
        .order_by(AuditLog.id)
    ).all()
    assert [x.action for x in log] == ["work.fee", "payment.added", "payment.deleted"]
    assert log[0].old == {"fee": None, "discount": 0} and log[-1].old["amount"] == 300


@requires_db
def test_fees_api(api, client, work):
    url = f"/api/v1/works/{work.id}"
    assert api.put(f"{url}/fee", json={"fee": 5000, "discount": 500}).json()["due"] == 4500
    body = {"amount": 2000, "paid_on": "2026-12-10", "method": "bkash", "note": "TrxID 8N7"}
    made = api.post(f"{url}/payments", json=body)
    assert made.status_code == 201 and made.json()["paid"] == 2000 and made.json()["due"] == 2500
    refused = api.post(f"{url}/payments", json={**body, "amount": 2501})
    assert refused.status_code == 422 and refused.json() == {"detail": "more_than_due", "field": "amount"}
    assert api.post(f"{url}/payments", json={**body, "amount": 10.5}).status_code == 422
    [row] = api.get("/api/v1/dues").json()
    assert (row["client_id"], row["due"], row["works"][0]["work_id"]) == (client.id, 2500, work.id)
    [saved] = made.json()["payments"]
    assert saved["note"] == "TrxID 8N7"
    assert api.delete(f"{url}/payments/{saved['id'] + 1}").status_code == 404
    assert api.delete(f"{url}/payments/{saved['id']}").json()["due"] == 4500
    anonymous = TestClient(create_app())
    assert anonymous.get("/api/v1/dues").status_code == 401
    assert anonymous.put(f"{url}/fee", json={"fee": 1}).status_code == 401
