"""Follow-ups: starting, pausing and steering the chase for one work's papers (F1, F3, F4, F5).

Writing and sending the reminders is in reminder_service. Nothing here contacts a client.
"""

from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Any

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.clock import DHAKA
from app.models.client import Client
from app.models.follow_up import FollowUp
from app.models.reminder_settings import ReminderSettings
from app.models.work import Work
from app.services import audit_service, link_service
from app.services import follow_up_rules as rules
from app.services.audit_service import Who
from app.services.client_service import SendingMode
from app.services.errors import InvalidData


class PlanData(BaseModel):
    model_config = ConfigDict(extra="forbid")

    sending_mode: SendingMode | None = None
    gap_days: int | None = Field(default=None, ge=1, le=60)  # None = as in the settings
    max_tries: int | None = Field(default=None, ge=1, le=10)


class FollowUpData(PlanData):
    first_on: date | None = None  # None = as soon as sending is allowed


@dataclass
class BoardRow:
    client: Client
    work: Work
    priority: rules.Priority


def get_settings(db: Session) -> ReminderSettings:
    found = db.get(ReminderSettings, 1)
    if found is None:
        found = ReminderSettings(id=1)
        db.add(found)
        db.flush()
    return found


def set_stopped(db: Session, stopped: bool, who: Who = "adviser") -> None:
    """ "Stop all sending", and turning it on again."""
    s = get_settings(db)
    if s.stopped != stopped:
        s.stopped = stopped
        audit_service.record(db, who, "sending.stopped" if stopped else "sending.resumed", "settings", s.id)
    db.commit()


def for_work(db: Session, work: Work) -> FollowUp | None:
    return db.scalar(select(FollowUp).where(FollowUp.work_id == work.id))


def board(db: Session, today: date) -> list[BoardRow]:
    """Every open work that is chased, or is missing papers with nobody chasing them. Most urgent first."""
    s = get_settings(db)
    rows = (
        select(Client, Work)
        .join(Work, Work.client_id == Client.id)
        .where(Work.status == "open", Client.archived_at.is_(None))
    )
    found = [
        BoardRow(client, work, rules.priority(work, s, today))
        for client, work in db.execute(rows).unique()
        if work.follow_up is not None or rules.papers_missing(work)
    ]
    colours = ["red", "orange", "yellow", "green"]
    found.sort(key=lambda r: (colours.index(r.priority), r.work.target_date or date.max, r.work.id))
    return found


def start(db: Session, work: Work, data: FollowUpData, now: datetime, who: Who = "adviser") -> FollowUp:
    """A new follow-up. A draft until the plan is approved, unless its mode needs no such approval."""
    if work.status != "open":
        raise InvalidData("work_not_open", "status")
    if for_work(db, work) is not None:
        raise InvalidData("follow_up_exists", "work_id")
    if not any(i.status == "missing" for i in work.items):
        raise InvalidData("nothing_missing", "items")
    if data.first_on is not None and data.first_on < now.astimezone(DHAKA).date():
        raise InvalidData("date_in_past", "first_on")
    s = get_settings(db)
    client = db.get_one(Client, work.client_id)
    begin = max(now, rules.opening_time(data.first_on, s)) if data.first_on else now
    mode = data.sending_mode or client.sending_mode or s.sending_mode
    f = FollowUp(
        work=work,
        state="draft" if mode == "approve_once" else "active",
        sending_mode=data.sending_mode,
        gap_days=data.gap_days or s.gap_days,
        max_tries=data.max_tries or s.max_tries,
        tries_used=0,
        next_action_at=rules.next_allowed(begin, s),
    )
    db.add(f)
    db.flush()
    _log(db, who, "started", f, {"work_id": work.id, "gap_days": f.gap_days, "max_tries": f.max_tries})
    db.commit()
    return f


def approve_plan(db: Session, f: FollowUp, now: datetime) -> None:
    """Only the adviser approves. Later reminders of this plan then go out without asking again."""
    if f.state != "draft":
        raise InvalidData("not_a_draft", "state")
    f.state, f.approved_at = "active", now
    f.next_action_at = rules.next_allowed(max(now, f.next_action_at or now), get_settings(db))
    _log(db, "adviser", "approved", f)
    db.commit()


def change_plan(db: Session, f: FollowUp, data: PlanData, who: Who = "adviser") -> None:
    """Another gap, number of tries or sending mode. The next reminder keeps its date."""
    s = get_settings(db)
    old = {"gap_days": f.gap_days, "max_tries": f.max_tries, "sending_mode": f.sending_mode}
    f.gap_days, f.max_tries = data.gap_days or s.gap_days, data.max_tries or s.max_tries
    f.sending_mode = data.sending_mode
    new = {"gap_days": f.gap_days, "max_tries": f.max_tries, "sending_mode": f.sending_mode}
    if old != new:
        audit_service.record(db, who, "follow_up.changed", "follow_up", f.id, old=old, new=new)
    db.commit()


def pause(db: Session, f: FollowUp, who: Who = "adviser") -> None:
    if f.state == "draft":
        raise InvalidData("not_started", "state")
    f.state, f.reason, f.promised_on, f.next_action_at = "paused", "", None, None
    _log(db, who, "paused", f)
    db.commit()


def resume(db: Session, f: FollowUp, now: datetime, who: Who = "adviser") -> None:
    """Carry on after a pause or a phone call, with all tries again."""
    if f.state not in ("paused", "needs_adviser", "promised"):
        raise InvalidData("not_stopped", "state")
    _restart(f, rules.next_allowed(now, get_settings(db)))
    _log(db, who, "resumed", f)
    db.commit()


def promise(db: Session, f: FollowUp, day: date, now: datetime, who: Who = "adviser") -> None:
    """The client said when. No reminder goes out before that day."""
    if f.state == "draft":
        raise InvalidData("not_started", "state")
    if day <= now.astimezone(DHAKA).date():
        raise InvalidData("date_in_past", "promised_on")
    s = get_settings(db)
    _restart(f, rules.next_allowed(rules.opening_time(day, s), s))
    f.state, f.promised_on = "promised", day
    _log(db, who, "promised", f, {"promised_on": day.isoformat()})
    db.commit()


def client_replied(db: Session, client: Client, who: Who = "system") -> None:
    """Any reply stops the reminders at once (F4), for everyone whose messages that person gets."""
    ids = [client.id, *(c.id for c in link_service.asked_together(db, client))]
    chased = select(FollowUp).join(FollowUp.work).where(Work.client_id.in_(ids), Work.status == "open")
    for f in db.scalars(chased.where(FollowUp.state.in_(["active", "promised"]))):
        needs_adviser(db, f, "replied", who)
    db.commit()


def set_client_paused(db: Session, client: Client, paused: bool, who: Who = "adviser") -> None:
    if client.reminders_paused != paused:
        client.reminders_paused = paused
        action = "client.reminders_paused" if paused else "client.reminders_resumed"
        audit_service.record(db, who, action, "client", client.id)
    db.commit()


def needs_adviser(db: Session, f: FollowUp, reason: str, who: Who = "system") -> None:
    """Hand over to the adviser. Without a commit: the caller saves it together with the cause."""
    f.state, f.reason, f.next_action_at = "needs_adviser", reason, None
    _log(db, who, "needs_adviser", f, {"reason": reason})


def paper_arrived(db: Session, work: Work, now: datetime) -> None:
    """The client is not silent, so count the tries afresh and give them time for the rest. No commit."""
    f = for_work(db, work)
    if f is not None and (f.state == "active" or (f.state == "needs_adviser" and f.reason == "silent")):
        _restart(f, _after_gap(db, f, now))


def work_reopened(db: Session, work: Work, now: datetime) -> None:
    """Old dates are long past by now; without this a reminder would go out the same minute. No commit."""
    f = for_work(db, work)
    if f is not None and f.state in ("active", "promised"):
        _restart(f, _after_gap(db, f, now))


def reminder_sent(db: Session, f: FollowUp, now: datetime) -> None:
    """One try used. After the last one the next action is to see if the client stayed silent. No commit."""
    tries = f.tries_used + 1
    _restart(f, _after_gap(db, f, now))
    f.tries_used = tries


def put_off(db: Session, f: FollowUp, now: datetime) -> None:
    """Leave out one reminder without using a try. No commit."""
    f.next_action_at = _after_gap(db, f, now)


def _after_gap(db: Session, f: FollowUp, now: datetime) -> datetime:
    return rules.next_allowed(now + timedelta(days=f.gap_days), get_settings(db))


def _restart(f: FollowUp, next_action_at: datetime) -> None:
    f.state, f.reason, f.promised_on, f.tries_used = "active", "", None, 0
    f.next_action_at = next_action_at


def _log(db: Session, who: Who, what: str, f: FollowUp, new: dict[str, Any] | None = None) -> None:
    audit_service.record(db, who, f"follow_up.{what}", "follow_up", f.id, new=new)
