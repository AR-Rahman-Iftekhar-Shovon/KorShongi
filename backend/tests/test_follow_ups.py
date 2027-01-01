"""The follow-up engine. Every test sets its own clock; nothing is ever sent."""

from datetime import UTC, date, datetime, timedelta

import pytest
from sqlalchemy import func, select

from app.core.clock import DHAKA
from app.models.follow_up import FollowUp
from app.models.message import Message
from app.models.reminder_settings import ReminderSettings
from app.models.required_item import RequiredItem
from app.models.work import Work
from app.models.work_type import WorkType
from app.services import (
    client_service,
    follow_up_service,
    link_service,
    reminder_service,
    starter_lists,
    work_service,
)
from app.services import follow_up_rules as rules
from app.services.client_service import ClientData
from app.services.errors import InvalidData
from app.services.follow_up_service import FollowUpData
from app.services.work_service import WorkData
from tests.conftest import requires_db


def at(day, hour=10, minute=0):
    """A time in Dhaka in January 2027. The 1st is a Friday."""
    return datetime(2027, 1, day, hour, minute, tzinfo=DHAKA)


SAT, MON, WED = at(2), at(4), at(6)


def office(**kw):
    values = dict(
        stopped=False, sending_mode="approve_once", start_hour=9, end_hour=20, days_off=[4],
        red_days=3, orange_days=7, yellow_days=15,
    )  # fmt: skip
    return ReminderSettings(**(values | kw))


def unsaved(statuses=("missing",), state="active", target=None, work="open", reason=""):
    items = [RequiredItem(status=s) for s in statuses]
    return FollowUp(state=state, reason=reason, work=Work(status=work, target_date=target, items=items))


# --- Rules without a database


@pytest.mark.parametrize(
    ("asked", "answer"),
    [
        (at(2, 9), at(2, 9)),
        (at(2, 19, 59), at(2, 19, 59)),
        (at(2, 8, 59), at(2, 9)),
        (at(2, 20), at(3, 9)),
        (at(1, 12), at(2, 9)),  # Friday
        (at(7, 21), at(9, 9)),  # Thursday evening: Friday is off
        (datetime(2027, 1, 7, 19, 0, tzinfo=UTC), at(9, 9)),  # already Friday in Dhaka
    ],
)
def test_reminders_wait_for_working_hours(asked, answer):
    assert rules.next_allowed(asked, office()) == answer


@pytest.mark.parametrize(
    ("days", "colour"),
    [
        (-1, "red"),
        (3, "red"),
        (4, "orange"),
        (7, "orange"),
        (8, "yellow"),
        (15, "yellow"),
        (16, "green"),
    ],
)
def test_priority_follows_the_days_left(days, colour):
    today = date(2027, 1, 2)
    f = unsaved(target=today + timedelta(days=days))
    assert rules.priority(f.work, office(), today) == colour
    f.work.items[0].status = "received"
    assert rules.priority(f.work, office(), today) == "green"


def test_priority_without_a_date_and_when_the_adviser_is_needed():
    today = date(2027, 1, 2)
    assert rules.priority(unsaved().work, office(), today) == "green"
    assert rules.priority(unsaved(state="needs_adviser", reason="silent").work, office(), today) == "red"
    far = unsaved(target=date(2027, 1, 12))
    assert rules.priority(far.work, office(orange_days=10), today) == "orange"


@pytest.mark.parametrize(
    ("f", "expected"),
    [
        (unsaved(), "waiting"),
        (unsaved(("missing", "received")), "partly_received"),
        (unsaved(("received", "not_needed")), "ready_to_check"),
        (unsaved(state="draft"), "draft"),
        (unsaved(state="promised"), "promised"),
        (unsaved(state="paused"), "paused"),
        (unsaved(state="needs_adviser", reason="silent"), "needs_adviser"),
        (unsaved(("received",), "needs_adviser", reason="silent"), "ready_to_check"),
        (unsaved(("received",), "needs_adviser", reason="replied"), "needs_adviser"),
        (unsaved(work="closed"), "closed"),
        (unsaved(work="cancelled"), "cancelled"),
    ],
)
def test_status_comes_from_the_papers(f, expected):
    assert rules.status(f) == expected


# --- The engine


@pytest.fixture
def kinds(db):
    starter_lists.add_starter_lists(db)
    return {t.key: t for t in db.scalars(select(WorkType)).unique()}


def make(db, name="Rahim Traders", phone="01711000000", **kw):
    data = {"language": "en", "message_permission": True, **kw}
    return client_service.create_client(
        db, ClientData(name=name, contacts=[{"name": "Abdur Rahim", "phone": phone}] if phone else [], **data)
    )


def work_for(db, client, kind, period="2026-27"):
    return work_service.create_work(db, client, kind, WorkData(period=period))


def chase(db, work, now=SAT, approve=True, **kw):
    f = follow_up_service.start(db, work, FollowUpData(**kw), now)
    if approve and f.state == "draft":
        follow_up_service.approve_plan(db, f, now)
    return f


def send_all(db, now):
    """What a sender will do. Returns the texts that would have gone out."""
    reminder_service.plan_due(db, now)
    out = []
    for id_ in db.scalars(select(Message.id).where(Message.status == "approved").order_by(Message.id)).all():
        if m := reminder_service.claim(db, id_, now):
            out.append(m.text)
            reminder_service.mark_sent(db, m, now)
    return out


def waiting(db):
    return db.scalars(select(Message).where(Message.status == "pending_approval")).all()


@requires_db
def test_silent_client_three_tries_then_the_adviser(db, kinds):
    f = chase(db, work_for(db, make(db), kinds["land_tax"]))
    sent_on = [d for d in range(2, 20) for _ in send_all(db, at(d))]
    assert sent_on == [2, 4, 6]  # Saturday, Monday, Wednesday
    assert (f.state, f.reason, f.tries_used) == ("needs_adviser", "silent", 3)


@requires_db
def test_the_adviser_is_told_after_the_last_gap_and_not_before(db, kinds):
    f = chase(db, work_for(db, make(db), kinds["land_tax"]), max_tries=1)
    assert len(send_all(db, SAT)) == 1
    send_all(db, at(4, 9, 59))
    assert f.state == "active"
    send_all(db, MON)
    assert f.state == "needs_adviser"
    follow_up_service.resume(db, f, MON)  # after the call
    assert f.tries_used == 0 and len(send_all(db, MON)) == 1


@requires_db
def test_nothing_goes_out_at_night_or_on_friday(db, kinds):
    f = chase(db, work_for(db, make(db), kinds["land_tax"]), now=at(7, 21))  # Thursday night
    assert f.next_action_at == at(9, 9)
    for now in (at(7, 21), at(8, 12), at(9, 8, 59)):
        assert send_all(db, now) == []
    assert len(send_all(db, at(9, 9))) == 1


@requires_db
def test_partial_papers_only_the_missing_one_is_asked_for(db, kinds):
    w = work_for(db, make(db), kinds["land_tax"])
    f = chase(db, w)
    [first] = send_all(db, SAT)
    assert "Khatian" in first and "dakhila" in first
    work_service.set_item_status(db, w, w.items[0], "received")
    assert rules.status(f) == "partly_received" and f.tries_used == 0
    f.next_action_at = MON  # arriving papers use the real clock
    [second] = send_all(db, MON)
    assert "Khatian" not in second and "dakhila" in second
    work_service.set_item_status(db, w, w.items[1], "received")
    f.next_action_at = WED
    assert send_all(db, WED) == [] and rules.status(f) == "ready_to_check"


@requires_db
def test_promised_date_no_reminder_before_it(db, kinds):
    c = make(db)
    land, trade = work_for(db, c, kinds["land_tax"]), work_for(db, c, kinds["trade_licence"])
    promised, other = chase(db, land), chase(db, trade)
    follow_up_service.promise(db, promised, date(2027, 1, 10), SAT)
    texts = [t for d in range(2, 10) for t in send_all(db, at(d))]
    assert texts and not any("Land development tax" in t for t in texts)
    follow_up_service.pause(db, other)
    [asked] = send_all(db, at(10))
    assert "Land development tax" in asked and promised.state == "active" and promised.promised_on is None
    with pytest.raises(InvalidData, match="date_in_past"):
        follow_up_service.promise(db, promised, date(2027, 1, 10), at(10))


@requires_db
def test_a_reply_stops_reminders_at_once_even_one_already_approved(db, kinds):
    c = make(db)
    f = chase(db, work_for(db, c, kinds["land_tax"]))
    [m] = reminder_service.plan_due(db, SAT)
    follow_up_service.client_replied(db, c)
    assert reminder_service.claim(db, m.id, SAT) is None and m.status == "cancelled"
    assert (f.state, f.reason) == ("needs_adviser", "replied") and send_all(db, at(20)) == []


@requires_db
def test_approve_once_asks_once(db, kinds):
    w = work_for(db, make(db), kinds["land_tax"])
    f = chase(db, w, approve=False)
    assert f.state == "draft" and send_all(db, SAT) == [] and waiting(db) == []
    follow_up_service.approve_plan(db, f, SAT)
    assert [len(send_all(db, t)) for t in (SAT, MON, WED)] == [1, 1, 1] and waiting(db) == []


@requires_db
def test_approve_each_asks_every_time_and_a_client_setting_beats_the_system(db, kinds):
    follow_up_service.get_settings(db).sending_mode = "automatic"
    careful = make(db, "Careful", "01711000001", sending_mode="approve_each")
    free = make(db, "Free", "01711000002")
    chase(db, work_for(db, careful, kinds["land_tax"]))
    chase(db, work_for(db, free, kinds["land_tax"]))
    for now in (SAT, MON):
        assert len(send_all(db, now)) == 1  # only the free one
        [m] = waiting(db)
        assert m.client_id == careful.id
        reminder_service.approve(db, m, now)
        assert len(send_all(db, now)) == 1


@requires_db
def test_a_follow_up_setting_beats_the_client(db, kinds):
    c = make(db, sending_mode="approve_each")
    chase(db, work_for(db, c, kinds["land_tax"]), sending_mode="automatic")
    assert len(send_all(db, SAT)) == 1


@requires_db
def test_an_outdated_text_cannot_be_approved(db, kinds):
    w = work_for(db, make(db, sending_mode="approve_each"), kinds["land_tax"])
    f = chase(db, w)
    [m] = reminder_service.plan_due(db, SAT)
    work_service.set_item_status(db, w, w.items[0], "received")
    f.next_action_at = SAT
    with pytest.raises(InvalidData, match="message_outdated"):
        reminder_service.approve(db, m, SAT)
    [fresh] = reminder_service.plan_due(db, SAT)
    assert "Khatian" not in fresh.text


@requires_db
def test_a_stricter_mode_holds_a_message_that_has_not_gone_yet(db, kinds):
    c = make(db)
    chase(db, work_for(db, c, kinds["land_tax"]))
    [m] = reminder_service.plan_due(db, SAT)
    c.sending_mode = "approve_each"
    assert reminder_service.claim(db, m.id, SAT) is None and m.status == "pending_approval"


@requires_db
def test_skipping_a_reminder_waits_for_the_next_and_uses_no_try(db, kinds):
    f = chase(db, work_for(db, make(db, sending_mode="approve_each"), kinds["land_tax"]))
    [m] = reminder_service.plan_due(db, SAT)
    reminder_service.skip(db, m, SAT)
    assert reminder_service.plan_due(db, at(3)) == [] and f.tries_used == 0
    assert len(reminder_service.plan_due(db, MON)) == 1


@requires_db
def test_one_message_a_day_for_all_works_and_linked_clients(db, kinds):
    shop, mill = make(db), make(db, "Rahim Rice Mill")
    link_service.link(db, shop, mill.id)
    chase(db, work_for(db, shop, kinds["land_tax"]))
    chase(db, work_for(db, shop, kinds["trade_licence"]))
    chase(db, work_for(db, mill, kinds["land_tax"]), first_on=date(2027, 1, 3))  # comes along a day early
    [text] = send_all(db, SAT)
    assert "Rahim Rice Mill: Land" in text and "Rahim Traders: Trade" in text
    late = make(db, "Rahim Cold Store")
    link_service.link(db, shop, late.id)
    chase(db, work_for(db, late, kinds["land_tax"]))
    assert send_all(db, at(2, 15)) == []  # the same person already had one today
    assert len(send_all(db, at(3))) == 1


@requires_db
def test_yesterdays_message_approved_today_is_still_the_only_one_today(db, kinds):
    shop, mill = make(db, sending_mode="approve_each"), make(db, "Rahim Rice Mill", sending_mode="automatic")
    link_service.link(db, shop, mill.id)
    chase(db, work_for(db, shop, kinds["land_tax"]))
    [m] = reminder_service.plan_due(db, SAT)
    reminder_service.approve(db, m, at(3))
    assert len(send_all(db, at(3))) == 1
    chase(db, work_for(db, mill, kinds["land_tax"]), now=at(3))
    assert reminder_service.plan_due(db, at(3, 15)) == []
    assert len(reminder_service.plan_due(db, MON)) == 1


@requires_db
def test_stop_all_and_pausing_a_client(db, kinds):
    c = make(db)
    chase(db, work_for(db, c, kinds["land_tax"]))
    [m] = reminder_service.plan_due(db, SAT)
    follow_up_service.set_stopped(db, True)
    assert reminder_service.claim(db, m.id, SAT) is None and send_all(db, MON) == []
    follow_up_service.set_stopped(db, False)
    follow_up_service.set_client_paused(db, c, True)
    assert send_all(db, MON) == []
    follow_up_service.set_client_paused(db, c, False)
    assert len(send_all(db, MON)) == 1


@requires_db
def test_a_client_who_cannot_be_messaged_goes_to_the_adviser(db, kinds):
    refused, unreachable = make(db, "No permission", message_permission=False), make(db, "No phone")
    unreachable.contacts[0].phone = None
    found = [chase(db, work_for(db, c, kinds["land_tax"])) for c in (refused, unreachable)]
    assert send_all(db, SAT) == [] and {f.state for f in found} == {"needs_adviser"}
    assert [f.reason for f in found] == ["no_permission", "no_contact"]


@requires_db
def test_restart_never_sends_twice(db, kinds):
    f = chase(db, work_for(db, make(db), kinds["land_tax"]))
    [m] = reminder_service.plan_due(db, SAT)
    assert reminder_service.plan_due(db, SAT) == []  # planned once
    assert reminder_service.claim(db, m.id, SAT) is m
    # The server stops here: nobody knows whether it went out. It is held, not sent again.
    assert reminder_service.claim(db, m.id, SAT) is None
    assert send_all(db, MON) == [] and m.status == "sending"
    reminder_service.mark_sent(db, m, MON)
    reminder_service.mark_sent(db, m, MON)
    assert f.tries_used == 1


@requires_db
def test_closed_and_reopened_work(db, kinds):
    w = work_for(db, make(db), kinds["land_tax"])
    f = chase(db, w)
    work_service.close_work(db, w, even_if_missing=True)
    assert send_all(db, SAT) == []
    work_service.reopen_work(db, w)
    assert f.next_action_at > datetime.now(UTC) + timedelta(days=1)  # no reminder the same minute


@requires_db
def test_one_broken_client_does_not_hold_up_the_others(db, kinds, monkeypatch):
    bad, good = make(db, "Bad", "01711000001"), make(db, "Good", "01711000002")
    for c in (bad, good):
        chase(db, work_for(db, c, kinds["land_tax"]))
    real = reminder_service.missing_papers_message

    def text(db, client, only):
        if client.name == "Bad":
            raise RuntimeError("broken")
        return real(db, client, only)

    monkeypatch.setattr(reminder_service, "missing_papers_message", text)
    assert [m.client_id for m in reminder_service.plan_due(db, SAT)] == [good.id]


@requires_db
def test_what_cannot_be_started(db, kinds):
    w = work_for(db, make(db), kinds["land_tax"])
    with pytest.raises(InvalidData, match="date_in_past"):
        chase(db, w, first_on=date(2027, 1, 1))
    chase(db, w)
    with pytest.raises(InvalidData, match="follow_up_exists"):
        chase(db, w)
    done = work_for(db, make(db, "Done"), kinds["land_tax"])
    for i in done.items:
        work_service.set_item_status(db, done, i, "received")
    with pytest.raises(InvalidData, match="nothing_missing"):
        chase(db, done)
    assert db.scalar(select(func.count()).select_from(FollowUp)) == 1
