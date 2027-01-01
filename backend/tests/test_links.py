import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.main import create_app
from app.models.audit_log import AuditLog
from app.models.client_group import ClientGroup
from app.models.work_type import WorkType
from app.services import client_service, link_service, starter_lists, work_service
from app.services.client_service import ClientData
from app.services.errors import InvalidData
from app.services.reminder_text import missing_papers_message
from app.services.work_service import WorkData
from tests.conftest import requires_db

RAHIM = {"name": "Abdur Rahim", "phone": "01711000000"}


@pytest.fixture
def land_tax(db):
    starter_lists.add_starter_lists(db)
    return db.scalars(select(WorkType).where(WorkType.key == "land_tax")).unique().one()


def make(db, name, contact=RAHIM, **kw):
    kw.setdefault("language", "en")
    return client_service.create_client(
        db, ClientData(name=name, contacts=[contact] if contact else [], **kw)
    )


def start(db, client, work_type):
    return work_service.create_work(db, client, work_type, WorkData(period="2026-27"))


def names(db, client):
    return [c.name for c in link_service.linked_clients(db, client)]


def groups(db):
    return db.scalar(select(func.count()).select_from(ClientGroup))


@requires_db
def test_linking_joins_circles_and_unlinking_takes_one_out(db):
    a, b, c, d = (make(db, n) for n in "ABCD")
    link_service.link(db, a, b.id)
    link_service.link(db, c, d.id)
    link_service.link(db, b, c.id)
    assert names(db, a) == ["B", "C", "D"] and names(db, d) == ["A", "B", "C"] and groups(db) == 1
    link_service.link(db, a, d.id)  # already linked: nothing happens
    link_service.unlink(db, a, b.id)
    assert names(db, b) == [] and names(db, a) == ["C", "D"]
    link_service.unlink(db, a, c.id)
    link_service.unlink(db, a, d.id)
    assert a.group_id is None and groups(db) == 0
    log = db.scalars(select(AuditLog.action).where(AuditLog.action.like("client.%linked"))).all()
    assert log.count("client.linked") == 3 and log.count("client.unlinked") == 3


@requires_db
def test_a_client_is_not_linked_to_itself_or_to_nobody(db):
    a = make(db, "A")
    for other, code in ((a.id, "same_client"), (9999, "unknown_client")):
        with pytest.raises(InvalidData, match=code):
            link_service.link(db, a, other)
    link_service.unlink(db, a, 9999)
    assert groups(db) == 0


@requires_db
def test_one_person_is_asked_once_for_all_their_businesses(db, land_tax):
    shop, mill = make(db, "Rahim Traders"), make(db, "Rahim Rice Mill", preferred_channel="sms")
    start(db, shop, land_tax), start(db, mill, land_tax)
    assert "Rice Mill" not in missing_papers_message(db, shop).text  # the same phone alone is not enough
    link_service.link(db, shop, mill.id)
    message = missing_papers_message(db, shop)
    assert message.missing_count == 4 and message.also_for == ["Rahim Rice Mill"]
    assert (
        message.text
        == """Dear Abdur Rahim,

We have not received the papers below yet. Please send what is missing when you can.

Rahim Traders: Land development tax, 2026-27
- Khatian (land record)
- Land tax receipt (dakhila)

Rahim Rice Mill: Land development tax, 2026-27
- Khatian (land record)
- Land tax receipt (dakhila)

Thank you."""
    )


@requires_db
@pytest.mark.parametrize(
    "other",
    [
        {"contact": {"name": "Salma", "phone": "01811000000"}},
        {"contact": None},
        {"contact": {**RAHIM, "email": "r@example.com"}, "preferred_channel": "email"},
    ],
)
def test_linked_clients_who_get_their_own_messages_are_never_mentioned(db, land_tax, other):
    husband, wife = make(db, "Abdur Rahim"), make(db, "Salma Begum", **other)
    start(db, husband, land_tax), start(db, wife, land_tax)
    link_service.link(db, husband, wife.id)
    for c, hidden in ((husband, "Salma Begum"), (wife, "Abdur Rahim:")):
        message = missing_papers_message(db, c)
        assert message.also_for == [] and message.missing_count == 2 and hidden not in message.text


@requires_db
def test_two_clients_without_any_contact_do_not_share_a_receiver(db):
    assert not link_service.same_receiver(make(db, "A", None), make(db, "B", None))


@requires_db
def test_a_received_paper_is_offered_to_linked_clients_and_not_to_archived_ones(db, land_tax):
    shop, mill, closed, stranger = (make(db, n) for n in ("Shop", "Mill", "Closed", "Stranger"))
    works = {c.name: start(db, c, land_tax) for c in (shop, mill, closed, stranger)}
    for c in (mill, closed):
        link_service.link(db, shop, c.id)
    client_service.set_archived(db, closed, True)
    w = works["Shop"]
    also = work_service.set_item_status(db, w, w.items[0], "received")
    assert [(a.client.name, a.item.name_en) for a in also] == [("Mill", "Khatian (land record)")]
    assert works["Mill"].items[0].status == "missing"  # only offered; the adviser decides
    assert missing_papers_message(db, shop).also_for == ["Mill"]


@requires_db
def test_links_api(api, db, land_tax):
    shop, mill = make(db, "Shop"), make(db, "Mill")
    start(db, mill, land_tax)
    url = f"/api/v1/clients/{shop.id}/linked"
    assert api.get(url).json() == []
    [row] = api.post(url, json={"client_id": mill.id}).json()
    assert (row["id"], row["missing_count"], row["asked_together"]) == (mill.id, 2, True)
    assert api.post(url, json={"client_id": shop.id}).json() == {
        "detail": "same_client",
        "field": "client_id",
    }
    assert [r["name"] for r in api.get(f"/api/v1/clients/{mill.id}/linked").json()] == ["Shop"]
    assert api.delete(f"{url}/{mill.id}").status_code == 204 and api.get(url).json() == []
    anonymous = TestClient(create_app())
    assert anonymous.get(url).status_code == 401 and anonymous.post(url, json={}).status_code == 401
