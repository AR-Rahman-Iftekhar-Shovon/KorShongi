from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.main import create_app
from app.models.audit_log import AuditLog
from app.models.work import Work
from app.models.work_type import WorkType
from app.services import client_service, starter_lists, work_service, work_type_service
from app.services.client_service import ClientData
from app.services.errors import InvalidData
from app.services.work_service import ItemData, WorkData
from app.services.work_type_service import TypePaperData, WorkTypeData
from tests.conftest import requires_db


def test_every_starter_paper_exists_and_is_used():
    used = [e if isinstance(e, str) else e[0] for t in starter_lists.WORK_TYPES for e in t[4]]
    assert set(used) == set(starter_lists.PAPERS)


@pytest.fixture
def types(db):
    starter_lists.add_starter_lists(db)
    return {t.key: t for t in db.scalars(select(WorkType)).unique()}


@pytest.fixture
def client(db):
    return client_service.create_client(db, ClientData(name="Rahim Traders"))


def start(db, client, work_type, **kw):
    kw.setdefault("period", {"yearly": "2026-27", "monthly": "2026-12"}.get(work_type.repeats, ""))
    return work_service.create_work(db, client, work_type, WorkData(**kw))


def item(work, name_en):
    return next(i for i in work.items if i.name_en == name_en)


def code(call, *args, **kw):
    with pytest.raises(InvalidData) as e:
        call(*args, **kw)
    return e.value.code


@requires_db
def test_starter_lists_never_overwrite_the_advisers_edits(db, types):
    land = types["land_tax"]
    work_type_service.save_work_type(db, land, WorkTypeData(name_bn="জমির কর", repeats="yearly"))
    assert starter_lists.add_starter_lists(db) == 0
    db.refresh(land)
    assert land.name_bn == "জমির কর" and land.papers == []


@requires_db
def test_new_work_gets_the_usual_papers_only(db, types, client):
    w = start(db, client, types["land_tax"])
    assert [i.name_en for i in w.items] == ["Khatian (land record)", "Land tax receipt (dakhila)"]
    assert {i.status for i in w.items} == {"missing"}


@requires_db
def test_each_tax_keeps_its_own_papers(db, types, client):
    income, vat = start(db, client, types["income_tax_individual"]), start(db, client, types["vat_return"])
    work_service.set_item_status(db, income, item(income, "Bank statement"), "received")
    assert len(work_service.missing_items(income)) == len(income.items) - 1
    assert len(work_service.missing_items(vat)) == len(vat.items)


@requires_db
def test_a_received_paper_is_offered_to_other_open_works_of_the_same_client_only(db, types, client):
    holding, licence = start(db, client, types["holding_tax"]), start(db, client, types["trade_licence"])
    closed = start(db, client, types["trade_licence"], label="Old shop")
    work_service.cancel_work(db, closed)
    other = client_service.create_client(db, ClientData(name="Karim Store"))
    start(db, other, types["trade_licence"])

    also = work_service.set_item_status(db, holding, item(holding, "Holding tax receipt"), "received")
    assert [a.work.id for a in also] == [licence.id]
    # Only offered: nothing is marked until the adviser says so.
    assert item(licence, "Holding tax receipt").status == "missing"
    assert work_service.set_item_status(db, holding, item(holding, "Holding tax bill"), "not_needed") == []


@requires_db
def test_received_can_be_undone(db, types, client):
    w = start(db, client, types["land_tax"])
    work_service.set_item_status(db, w, w.items[0], "received")
    assert w.items[0].received_at is not None
    work_service.set_item_status(db, w, w.items[0], "missing")
    assert w.items[0].received_at is None


@requires_db
@pytest.mark.parametrize(
    ("repeats", "good", "bad"),
    [
        ("yearly", ["2026-27", "2099-00"], ["", "2026", "2026-28", "2026-12"]),
        ("monthly", ["2026-12"], ["", "2026-13", "2026-1", "2026-Q1"]),
        ("quarterly", ["2026-Q4"], ["2026-Q5", "2026-12"]),
        ("once", [""], ["2026-27"]),
    ],
)
def test_period_must_fit_how_often_the_work_repeats(db, types, client, repeats, good, bad):
    for period in bad:
        data = WorkData(repeats=repeats, period=period)
        assert code(work_service.create_work, db, client, types["vat_return"], data) == "invalid_period"
    for period in good:
        start(db, client, types["vat_return"], repeats=repeats, period=period)


@requires_db
def test_same_open_work_twice_is_refused_but_a_label_tells_two_shops_apart(db, types, client):
    first = start(db, client, types["trade_licence"])
    assert code(start, db, client, types["trade_licence"]) == "same_work_exists"
    start(db, client, types["trade_licence"], label="Mirpur shop")
    work_service.cancel_work(db, first)
    start(db, client, types["trade_licence"])
    assert code(work_service.reopen_work, db, first) == "same_work_exists"


@requires_db
def test_closing_with_missing_papers_needs_a_second_yes(db, types, client):
    w = start(db, client, types["land_tax"])
    assert code(work_service.close_work, db, w) == "papers_missing"
    assert work_service.close_work(db, w, even_if_missing=True).status == "closed"
    assert code(work_service.set_item_status, db, w, w.items[0], "received") == "work_not_open"
    assert code(work_service.update_work, db, w, WorkData(period="2026-27")) == "work_not_open"
    assert work_service.reopen_work(db, w).closed_at is None

    for i in w.items:
        work_service.set_item_status(db, w, i, "received")
    assert work_service.close_work(db, w).status == "closed"


@requires_db
def test_editing_keeps_received_papers_and_logs_changes(db, types, client):
    w = start(db, client, types["land_tax"])
    work_service.set_item_status(db, w, w.items[0], "received")
    kept = w.items[0]
    data = WorkData(
        period="2026-27",
        target_date=date(2027, 1, 31),
        items=[
            ItemData(name_bn="নামজারির কাগজ"),
            ItemData(id=kept.id, paper_id=kept.paper_id, name_en=kept.name_en, note="Savar plot"),
        ],
    )
    work_service.update_work(db, w, data)
    db.expire_all()
    assert [(i.name_bn or i.name_en, i.note, i.status) for i in w.items] == [
        ("নামজারির কাগজ", "", "missing"),
        ("Khatian (land record)", "Savar plot", "received"),
    ]
    log = db.scalars(select(AuditLog).where(AuditLog.action == "work.updated")).one()
    assert set(log.new) == {"target_date", "items"}

    # Leaving items out changes only the rest.
    work_service.update_work(db, w, WorkData(period="2026-27", notes="Call first"))
    assert len(w.items) == 2


@requires_db
def test_bad_edits_save_nothing(db, types, client):
    a, b = start(db, client, types["land_tax"]), start(db, client, types["holding_tax"])
    bad = WorkData(period="2026-27", notes="x", items=[ItemData(name_en="New"), ItemData(id=b.items[0].id)])
    assert code(work_service.update_work, db, a, bad) == "unknown_item"
    assert (
        code(work_service.update_work, db, a, WorkData(period="2026-27", items=[ItemData()]))
        == "name_required"
    )
    db.expire_all()
    assert len(a.items) == 2 and a.notes == ""


@requires_db
def test_archived_client_or_kind_gets_no_new_work(db, types, client):
    work_type_service.set_work_type_archived(db, types["customs"], True)
    assert code(start, db, client, types["customs"]) == "work_type_archived"
    client_service.set_archived(db, client, True)
    assert code(start, db, client, types["land_tax"]) == "client_archived"


@requires_db
def test_adviser_edits_a_kind_without_touching_started_works(db, types, client):
    w = start(db, client, types["land_tax"])
    khatian = types["land_tax"].papers[0]
    saved = work_type_service.save_work_type(
        db,
        types["land_tax"],
        WorkTypeData(
            name_bn="জমির কর",
            repeats="yearly",
            papers=[
                TypePaperData(name_en="bank STATEMENT"),
                TypePaperData(name_bn="নামজারি"),
                TypePaperData(paper_id=khatian.paper_id, usual=False, when_bn="নতুন হলে"),
            ],
        ),
    )
    db.expire_all()
    # A known name reuses the shared paper instead of making a second "Bank statement".
    assert saved.papers[0].paper.key == "bank_statement"
    assert [p.usual for p in saved.papers] == [True, True, False]
    assert [i.name_en for i in w.items] == ["Khatian (land record)", "Land tax receipt (dakhila)"]

    twice = WorkTypeData(name_bn="X", papers=[TypePaperData(name_bn="নামজারি")] * 2)
    assert code(work_type_service.save_work_type, db, None, twice) == "duplicate_paper"


@requires_db
def test_renaming_a_paper_shows_in_every_kind_but_not_in_started_works(db, types, client):
    w = start(db, client, types["trade_licence"])
    holding = types["holding_tax"]
    receipt = holding.papers[1]

    def save(name_bn, name_en):
        row = TypePaperData(paper_id=receipt.paper_id, name_bn=name_bn, name_en=name_en)
        return work_type_service.save_work_type(db, holding, WorkTypeData(name_bn="হোল্ডিং", papers=[row]))

    save("পৌরকরের রশিদ", "City tax receipt")
    db.expire_all()
    assert "City tax receipt" in [p.paper.name_en for p in types["trade_licence"].papers]
    assert item(w, "Holding tax receipt").status == "missing"
    assert db.scalars(select(AuditLog).where(AuditLog.action == "paper.renamed")).one().new["name_bn"]

    # No names sent: the shared name stays.
    save("", "")
    db.expire_all()
    assert holding.papers[0].paper.name_en == "City tax receipt"

    # Two papers with one name could not be told apart.
    assert code(save, "X", "bank statement") == "paper_name_taken"
    db.expire_all()
    assert holding.papers[0].paper.name_bn == "পৌরকরের রশিদ"


@requires_db
def test_open_works_come_first_by_target_date(db, types, client):
    no_date = start(db, client, types["land_tax"])
    late = start(db, client, types["holding_tax"], target_date=date(2027, 3, 1))
    soon = start(db, client, types["trade_licence"], target_date=date(2027, 1, 10))
    done = start(db, client, types["vat_registration"])
    work_service.close_work(db, done, even_if_missing=True)
    assert [w.id for w in work_service.list_works(db, client)] == [soon.id, late.id, no_date.id, done.id]


@pytest.mark.parametrize(
    ("repeats", "period", "following", "starts"),
    [
        ("monthly", "2026-11", "2026-12", date(2026, 12, 1)),
        ("monthly", "2026-12", "2027-01", date(2027, 1, 1)),
        ("quarterly", "2026-Q3", "2026-Q4", date(2026, 10, 1)),
        ("quarterly", "2026-Q4", "2027-Q1", date(2027, 1, 1)),
        ("yearly", "2026-27", "2027-28", date(2027, 7, 1)),
        ("yearly", "2098-99", "2099-00", date(2099, 7, 1)),
    ],
)
def test_next_period_and_when_it_begins(repeats, period, following, starts):
    w = Work(repeats=repeats, period=period)
    assert work_service.next_period(w) == following
    assert work_service.next_period_started(w, starts)
    assert not work_service.next_period_started(w, starts - timedelta(days=1))


def test_work_done_once_has_no_next_period():
    w = Work(repeats="once", period="")
    assert work_service.next_period(w) is None and not work_service.next_period_started(w)


@requires_db
def test_next_work_asks_for_the_same_papers_again(db, types, client):
    papers = [
        ItemData(paper_id=types["vat_return"].papers[0].paper_id, note="all shops"),
        ItemData(name_bn="নিজের কাগজ"),
        ItemData(name_en="Not this client"),
    ]
    w = start(
        db,
        client,
        types["vat_return"],
        label="Mirpur",
        target_date=date(2027, 1, 31),
        notes="x",
        items=papers,
    )
    work_service.set_item_status(db, w, w.items[0], "received")
    work_service.set_item_status(db, w, w.items[2], "not_needed")
    w = work_service.close_work(db, w, even_if_missing=True)

    following = work_service.start_next_work(db, w)
    assert (following.period, following.label, following.repeats) == ("2027-01", "Mirpur", "monthly")
    assert following.target_date == date(2027, 2, 28)  # no 31 February
    assert following.notes == ""
    assert [(i.paper_id is not None, i.note, i.status) for i in following.items] == [
        (True, "all shops", "missing"),
        (False, "", "missing"),
    ]
    assert w.status == "closed" and w.items[0].status == "received"


@requires_db
def test_next_work_is_not_started_twice(db, types, client):
    w = start(db, client, types["vat_return"])
    following = work_service.start_next_work(db, w)
    assert code(work_service.start_next_work, db, w) == "next_work_exists"
    # Also once it is finished; but a cancelled one may be started again.
    work_service.close_work(db, following, even_if_missing=True)
    assert code(work_service.start_next_work, db, w) == "next_work_exists"
    work_service.reopen_work(db, following)
    work_service.cancel_work(db, following)
    assert work_service.start_next_work(db, w).period == "2027-01"

    once = start(db, client, types["vat_registration"])
    assert code(work_service.start_next_work, db, once) == "does_not_repeat"


@requires_db
def test_api_from_kind_to_closed_work(api, types, client):
    kinds = {t["name_en"]: t for t in api.get("/api/v1/work-types").json()}
    land = kinds["Land development tax"]
    assert [p["usual"] for p in land["papers"]] == [True, True, False]
    assert api.get(f"/api/v1/work-types/{land['id']}").json() == land
    assert api.get("/api/v1/work-types/9999").status_code == 404

    made = api.post(
        f"/api/v1/clients/{client.id}/works",
        json={"work_type_id": land["id"], "period": "2026-27", "target_date": "2027-01-31"},
    )
    assert made.status_code == 201 and made.json()["missing_count"] == 2
    url = f"/api/v1/works/{made.json()['id']}"
    for i in made.json()["items"]:
        r = api.put(f"{url}/items/{i['id']}/status", json={"status": "received"})
    assert r.json()["work"]["received_count"] == 2 and r.json()["also_needed_in"] == []
    body = {
        "period": "2026-27",
        "target_date": "2027-01-31",
        "submitted_on": "2027-01-20",
        "reference": "ACK-1",
    }
    assert api.put(url, json=body).json()["reference"] == "ACK-1"
    assert api.post(f"{url}/close", json={}).json()["status"] == "closed"
    assert made.json()["next_period"] == "2027-28"
    following = api.post(f"{url}/next")
    assert following.status_code == 201 and following.json()["period"] == "2027-28"
    assert following.json()["target_date"] == "2028-01-31" and following.json()["missing_count"] == 2
    assert api.post(f"{url}/next").json() == {"detail": "next_work_exists", "field": "period"}
    assert api.post(f"/api/v1/works/{following.json()['id']}/cancel").status_code == 200
    assert api.post(f"{url}/reopen").json()["status"] == "open"
    assert len(api.get(f"/api/v1/clients/{client.id}/works").json()) == 2

    early = api.post(f"{url}/items/999/status", json={"status": "verified"})
    assert early.status_code == 405
    item_url = f"{url}/items/{made.json()['items'][0]['id']}/status"
    assert api.put(item_url, json={"status": "verified"}).status_code == 422
    assert api.put(f"{url}/items/999999/status", json={"status": "received"}).status_code == 404


@requires_db
def test_work_api_needs_login(db):
    anonymous = TestClient(create_app())
    for path in ["/work-types", "/work-types/1", "/papers", "/works/1", "/clients/1/works"]:
        assert anonymous.get(f"/api/v1{path}").status_code == 401, path
