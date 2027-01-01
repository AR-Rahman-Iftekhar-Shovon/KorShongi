from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.main import create_app
from app.models.work import Work
from app.models.work_type import WorkType
from app.services import client_service, starter_lists, work_service, work_type_service
from app.services.bulk_work_service import StartManyData, plan_for_all, start_many
from app.services.client_service import ClientData
from app.services.errors import InvalidData
from app.services.work_service import ItemData, WorkData
from tests.conftest import requires_db


@pytest.fixture
def vat(db):
    starter_lists.add_starter_lists(db)
    return db.scalars(select(WorkType).where(WorkType.key == "vat_return")).unique().one()


@pytest.fixture
def clients(db):
    return [client_service.create_client(db, ClientData(name=n)) for n in ("Alif", "Bina", "Chadni", "Dalim")]


def add(db, client, work_type, period, **kw):
    return work_service.create_work(db, client, work_type, WorkData(period=period, **kw))


def january(clients, **kw):
    return StartManyData(repeats="monthly", period="2027-01", client_ids=[c.id for c in clients], **kw)


def plans(db, vat, repeats="monthly", period="2027-01"):
    return {p.client.name: p for p in plan_for_all(db, vat, repeats, period)}


@requires_db
def test_plan_tells_who_had_it_who_has_it_and_who_has_another_rhythm(db, vat, clients):
    alif, bina, chadni, dalim = clients
    add(db, alif, vat, "2026-12")
    add(db, bina, vat, "2027-01")
    add(db, chadni, vat, "2026-Q4", repeats="quarterly")
    work_service.cancel_work(db, add(db, dalim, vat, "2027-01"))
    p = plans(db, vat)
    assert list(p) == ["Alif", "Bina", "Chadni", "Dalim"]
    assert [(x.labels, x.had_before, x.other_repeats) for x in p.values()] == [
        ([""], True, None),
        ([], False, None),
        ([""], False, "quarterly"),
        ([""], False, None),  # a cancelled work does not count
    ]


@requires_db
def test_each_client_gets_their_own_papers_again(db, vat, clients):
    alif, bina, *_ = clients
    own = [ItemData(name_en="Own paper", note="both shops"), ItemData(name_en="Not needed here")]
    last = add(db, alif, vat, "2026-12", items=own)
    work_service.set_item_status(db, last, last.items[0], "received")
    work_service.set_item_status(db, last, last.items[1], "not_needed")

    result = start_many(db, vat, january([alif, bina], target_date=date(2027, 2, 10)))
    assert (result.works, result.clients, result.skipped) == (2, 2, 0)
    a, b = (next(w for w in work_service.list_works(db, c) if w.period == "2027-01") for c in (alif, bina))
    assert [(i.name_en, i.note, i.status) for i in a.items] == [("Own paper", "both shops", "missing")]
    assert len(b.items) == sum(p.usual for p in vat.papers)
    assert a.target_date == b.target_date == date(2027, 2, 10)


@requires_db
def test_two_shops_get_two_works_and_shops_no_longer_served_none(db, vat, clients):
    alif = clients[0]
    add(db, alif, vat, "2026-10", label="Closed shop")
    add(db, alif, vat, "2026-12", label="Mirpur")
    add(db, alif, vat, "2026-12", label="Uttara")
    add(db, alif, vat, "2027-01", label="Uttara")
    assert plans(db, vat)["Alif"].labels == ["Mirpur"]
    assert start_many(db, vat, january([alif])).works == 1
    assert plans(db, vat)["Alif"].labels == []


@requires_db
def test_pressing_twice_starts_nothing_twice(db, vat, clients):
    start_many(db, vat, january(clients))
    client_service.set_archived(db, clients[0], True)
    again = start_many(db, vat, january(clients))
    assert (again.works, again.clients, again.skipped) == (0, 0, 4)
    assert db.scalar(select(func.count()).select_from(Work)) == 4


@requires_db
def test_bad_requests_start_nothing(db, vat, clients):
    bad = [
        (StartManyData(repeats="monthly", period="2027-13", client_ids=[1]), "invalid_period"),
        (
            StartManyData(repeats="monthly", period="2027-01", client_ids=[clients[0].id, 9999]),
            "unknown_client",
        ),
    ]
    for data, expected in bad:
        with pytest.raises(InvalidData) as e:
            start_many(db, vat, data)
        assert e.value.code == expected
    work_type_service.set_work_type_archived(db, vat, True)
    with pytest.raises(InvalidData) as e:
        start_many(db, vat, january(clients))
    assert e.value.code == "work_type_archived"
    assert db.scalar(select(func.count()).select_from(Work)) == 0


@requires_db
def test_work_done_once_can_be_started_again_after_it_is_finished(db, vat, clients):
    first = add(db, clients[0], vat, "", repeats="once")
    assert plans(db, vat, "once", "")["Alif"].labels == []
    work_service.close_work(db, first, even_if_missing=True)
    assert plans(db, vat, "once", "")["Alif"].labels == [""]


@requires_db
def test_start_many_api(api, vat, clients):
    url = f"/api/v1/work-types/{vat.id}/start-many"
    listed = api.get(url, params={"repeats": "monthly", "period": "2027-01"}).json()
    assert [c["name"] for c in listed] == ["Alif", "Bina", "Chadni", "Dalim"]
    body = {"repeats": "monthly", "period": "2027-01", "client_ids": [listed[0]["client_id"]]}
    made = api.post(url, json=body)
    assert made.status_code == 201 and made.json() == {"works": 1, "clients": 1, "skipped": 0}
    assert api.post(url, json={**body, "client_ids": []}).status_code == 422
    assert api.get(url, params={"repeats": "monthly", "period": "x"}).json()["detail"] == "invalid_period"
    anonymous = TestClient(create_app())
    assert anonymous.get(url, params={"repeats": "once"}).status_code == 401
    assert anonymous.post(url, json=body).status_code == 401
