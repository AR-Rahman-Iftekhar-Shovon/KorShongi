from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.clock import dhaka_today
from app.main import create_app
from app.models.work_type import WorkType
from app.services import client_service, starter_lists, work_service
from app.services.client_service import ClientData
from app.services.work_service import WorkData
from tests.conftest import requires_db


@pytest.fixture
def start_work(db):
    starter_lists.add_starter_lists(db)
    kind = db.scalars(select(WorkType).where(WorkType.key == "land_tax")).unique().one()

    def start(name="Rahim Traders", days=None):
        contact = {"name": "Abdur Rahim", "phone": f"0171100{sum(map(ord, name)) % 10000:04d}"}
        client = client_service.create_client(
            db, ClientData(name=name, language="en", message_permission=True, contacts=[contact])
        )
        target = dhaka_today() + timedelta(days=days) if days is not None else None
        return work_service.create_work(db, client, kind, WorkData(period="2026-27", target_date=target))

    return start


@requires_db
def test_start_change_promise_pause_and_resume(api, start_work):
    w = start_work()
    url = f"/api/v1/works/{w.id}/follow-up"
    shown = api.get(f"{url}/preview").json()
    assert "Khatian" in shown["text"] and shown["allowed"] and shown["channel"] == "whatsapp"
    assert api.post(f"{url}/pause").status_code == 404

    f = api.post(url, json={"gap_days": 3}).json()["follow_up"]
    assert (f["status"], f["gap_days"], f["max_tries"], f["tries_used"]) == ("waiting", 3, 3, 0)
    assert f["next_action_at"] is not None
    assert api.post(url, json={}).json()["detail"] == "follow_up_exists"
    f = api.put(url, json={"max_tries": 5, "sending_mode": "approve_each"}).json()["follow_up"]
    assert (f["gap_days"], f["max_tries"], f["sending_mode"]) == (2, 5, "approve_each")

    today = dhaka_today()
    refused = api.post(f"{url}/promise", json={"promised_on": today.isoformat()})
    assert refused.status_code == 422 and refused.json() == {"detail": "date_in_past", "field": "promised_on"}
    day = (today + timedelta(days=5)).isoformat()
    f = api.post(f"{url}/promise", json={"promised_on": day}).json()["follow_up"]
    assert (f["status"], f["promised_on"]) == ("promised", day)
    f = api.post(f"{url}/pause").json()["follow_up"]
    assert (f["status"], f["next_action_at"]) == ("paused", None)
    assert api.post(f"{url}/resume").json()["follow_up"]["status"] == "waiting"
    [listed] = api.get(f"/api/v1/clients/{w.client_id}/works").json()
    assert listed["follow_up"]["status"] == "waiting"


@requires_db
def test_the_board_is_sorted_by_urgency_and_shows_work_nobody_chases(api, start_work, db):
    later, late, done = start_work("Later", 10), start_work("Late", -1), start_work("All in", 1)
    api.post(f"/api/v1/works/{later.id}/follow-up", json={})
    api.post(f"/api/v1/works/{done.id}/follow-up", json={})
    for item in done.items:
        work_service.set_item_status(db, done, item, "received")
    finished = start_work("Finished", 0)
    work_service.close_work(db, finished, even_if_missing=True)
    rows = api.get("/api/v1/follow-ups").json()
    assert [(r["client_name"], r["priority"], r["follow_up"] and r["follow_up"]["status"]) for r in rows] == [
        ("Late", "red", None),
        ("Later", "yellow", "waiting"),
        ("All in", "green", "ready_to_check"),
    ]
    assert len(rows[0]["missing"]) == 2 and rows[2]["missing"] == [] and late.follow_up is None


@requires_db
def test_stop_all_is_remembered_and_nothing_is_connected(api):
    assert api.get("/api/v1/sending").json() == {
        "stopped": False,
        "connected": False,
        "sending_mode": "approve_once",
        "gap_days": 2,
        "max_tries": 3,
    }
    assert api.put("/api/v1/sending", json={"stopped": True}).json()["stopped"] is True
    assert api.get("/api/v1/sending").json()["stopped"] is True


@requires_db
def test_follow_ups_need_a_login(db):
    anonymous = TestClient(create_app())
    for path in ("follow-ups", "sending", "works/1/follow-up/preview"):
        assert anonymous.get(f"/api/v1/{path}").status_code == 401
