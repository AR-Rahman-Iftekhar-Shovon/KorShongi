from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.clock import dhaka_today
from app.main import create_app
from app.models.audit_log import AuditLog
from app.services import client_service, original_service
from app.services.client_service import ClientData
from app.services.errors import InvalidData
from app.services.original_service import OriginalData, ReturnData
from tests.conftest import requires_db

DAY = date(2026, 12, 10)


@pytest.fixture
def client(db):
    return client_service.create_client(db, ClientData(name="Rahim Traders"))


def add(db, client, name="Deed", day=DAY, **kw):
    return original_service.save_original(db, client.id, None, OriginalData(name=name, received_on=day, **kw))


def give_back(db, client, *papers, day=DAY, to=""):
    data = ReturnData(ids=[p.id for p in papers], returned_on=day, returned_to=to)
    original_service.return_originals(db, client, data)


def code(call, *args, **kw):
    with pytest.raises(InvalidData) as e:
        call(*args, **kw)
    return e.value.code


@requires_db
def test_held_papers_come_first_and_several_go_back_together(db, client):
    deed, licence, khatian = add(db, client), add(db, client, "Licence"), add(db, client, "Khatian")
    give_back(db, client, deed, licence, day=DAY + timedelta(days=3), to="His brother")
    listed = original_service.list_originals(db, client)
    assert [(p.name, p.returned_to) for p in listed] == [
        ("Khatian", ""),
        ("Licence", "His brother"),
        ("Deed", "His brother"),
    ]
    assert original_service.count_held(db, client) == 1
    assert khatian.returned_on is None


@requires_db
def test_a_bad_return_changes_nothing(db, client):
    deed, licence = add(db, client), add(db, client, "Licence", DAY + timedelta(days=5))
    other = client_service.create_client(db, ClientData(name="Karim Store"))
    theirs = add(db, other)
    assert code(give_back, db, client, deed, theirs) == "unknown_original"
    assert code(give_back, db, client, deed, licence) == "returned_before_received"
    assert code(give_back, db, client, deed, day=dhaka_today() + timedelta(days=1)) == "future_date"
    assert original_service.count_held(db, client) == 2
    give_back(db, client, deed)
    assert code(give_back, db, client, deed) == "already_returned"


@requires_db
def test_mistakes_can_be_corrected_and_stay_in_the_log(db, client):
    deed = add(db, client, note="Cupboard 2")
    give_back(db, client, deed, to="Rahim")
    late = OriginalData(name="Deed", received_on=DAY + timedelta(days=1))
    assert code(original_service.save_original, db, client.id, deed, late) == "returned_before_received"
    original_service.undo_return(db, deed)
    assert (deed.returned_on, deed.returned_to) == (None, "")
    original_service.save_original(db, client.id, deed, OriginalData(name="Sale deed", received_on=DAY))
    original_service.delete_original(db, deed)
    assert original_service.list_originals(db, client) == []
    log = db.scalars(
        select(AuditLog).where(AuditLog.record_type == "original_paper").order_by(AuditLog.id)
    ).all()
    assert [x.action.removeprefix("original.") for x in log] == [
        "received",
        "returned",
        "return_undone",
        "updated",
        "deleted",
    ]
    assert log[-1].old["name"] == "Sale deed"


@requires_db
def test_name_and_date_are_checked(db, client):
    assert code(add, db, client, "  ") == "name_required"
    assert code(add, db, client, day=dhaka_today() + timedelta(days=1)) == "future_date"
    add(db, client, day=dhaka_today())


@requires_db
def test_originals_api(api, client):
    url = f"/api/v1/clients/{client.id}/originals"
    made = api.post(url, json={"name": "Deed", "received_on": "2026-12-10"})
    assert made.status_code == 201 and made.json()["returned_on"] is None
    assert api.get(f"/api/v1/clients/{client.id}").json()["originals_held"] == 1
    one = f"/api/v1/originals/{made.json()['id']}"
    body = {"ids": [made.json()["id"]], "returned_on": "2026-12-12", "returned_to": "Rahim"}
    assert api.post(f"{url}/return", json=body).json()[0]["returned_to"] == "Rahim"
    assert api.get(f"/api/v1/clients/{client.id}").json()["originals_held"] == 0
    assert api.post(f"{one}/undo-return").json()["returned_on"] is None
    assert api.put(one, json={"name": "Old deed", "received_on": "2026-12-09"}).json()["name"] == "Old deed"
    assert api.delete(one).status_code == 204
    assert api.delete(one).status_code == 404 and api.get(url).json() == []
    anonymous = TestClient(create_app())
    assert anonymous.get(url).status_code == 401 and anonymous.delete(one).status_code == 401
