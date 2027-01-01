"""Reminders: which are due, one combined message per person per day, and the last check before sending.

plan_due() runs every minute and only writes messages down. A sender then does, for each approved message:
claim() -> call the provider -> mark_sent(). Every rule is checked again in claim(), because a paper, a reply
or "Stop all sending" may have come in between. No sender exists yet, so nothing leaves the app.
"""

import logging
from dataclasses import dataclass
from datetime import datetime, time

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.clock import DHAKA
from app.models.client import Client
from app.models.follow_up import FollowUp
from app.models.message import Message
from app.models.reminder_settings import ReminderSettings
from app.models.work import Work
from app.services import audit_service, follow_up_service, link_service
from app.services import follow_up_rules as rules
from app.services.errors import InvalidData
from app.services.reminder_text import missing_papers_message

log = logging.getLogger(__name__)

_ONE_AT_A_TIME = 7_310_001  # any fixed number: the database lock for plan_due
_UNSENT = ("pending_approval", "approved")


@dataclass
class _Draft:
    client: Client  # the one addressed
    channel: str
    receiver: str
    text: str
    follow_ups: list[FollowUp]
    needs_approval: bool

    def same_as(self, m: Message) -> bool:
        return (self.channel, self.receiver, self.text, {f.id for f in self.follow_ups}) == (
            m.channel,
            m.receiver,
            m.text,
            {f.id for f in m.follow_ups},
        )


def plan_due(db: Session, now: datetime) -> list[Message]:
    """Write the reminders that are due, and tell the adviser about clients who stayed silent."""
    if not db.scalar(select(func.pg_try_advisory_xact_lock(_ONE_AT_A_TIME))):
        return []  # the previous run is still busy
    s = follow_up_service.get_settings(db)
    written: list[Message] = []
    if rules.sending_allowed(now, s):
        seen: set[int] = set()
        for client_id in _clients_due(db, now):
            if client_id in seen:
                continue
            try:
                with db.begin_nested():  # one client's problem must not hold up the others
                    people = _asked_as_one(db, db.get_one(Client, client_id))
                    seen.update(c.id for c in people)
                    _hand_over(db, people, now)
                    if not s.stopped and (m := _write(db, people, s, now)):
                        written.append(m)
            except Exception:
                log.exception("Could not plan the reminder for client %s", client_id)
    db.commit()
    return written


@dataclass
class Preview:
    text: str
    channel: str
    receiver: str | None
    allowed: bool  # the client agreed to get messages


def preview(db: Session, work: Work) -> Preview:
    """What the first reminder for this work would say, for the adviser to read before starting."""
    client = db.get_one(Client, work.client_id)
    people = _asked_as_one(db, client)
    others = {f.work_id for f in _chased(db, [c.id for c in people]) if f.state == "active"}
    return Preview(
        text=missing_papers_message(db, client, {work.id, *others}).text,
        channel=client.preferred_channel,
        receiver=link_service.receiver(client),
        allowed=client.message_permission,
    )


def approve(db: Session, m: Message, now: datetime) -> None:
    """The adviser says yes to exactly this text. If anything changed since, it must be looked at again."""
    if m.status != "pending_approval":
        raise InvalidData("not_waiting", "status")
    s = follow_up_service.get_settings(db)
    draft = _draft(db, _asked_as_one(db, db.get_one(Client, m.client_id)), s, now)
    if draft is None or not draft.same_as(m):
        _cancel(db, m)
        db.commit()
        raise InvalidData("message_outdated", "text")
    m.status, m.approved_at = "approved", now
    for f in m.follow_ups:
        f.approved_at = f.approved_at or now
    audit_service.record(db, "adviser", "message.approved", "message", m.id)
    db.commit()


def skip(db: Session, m: Message, now: datetime) -> None:
    """The adviser does not want this reminder. The next one comes after the usual gap."""
    if m.status not in _UNSENT:
        raise InvalidData("not_waiting", "status")
    for f in m.follow_ups:
        if f.state in ("active", "promised"):
            follow_up_service.put_off(db, f, now)
    _cancel(db, m, "adviser")
    db.commit()


def claim(db: Session, message_id: int, now: datetime) -> Message | None:
    """Take a message for sending, or None when it must not go now. Saved as "sending" first."""
    m = db.scalar(
        select(Message)
        .where(Message.id == message_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    s = follow_up_service.get_settings(db)
    if m is None or m.status != "approved" or s.stopped or not rules.sending_allowed(now, s):
        db.commit()
        return None
    draft = _draft(db, _asked_as_one(db, db.get_one(Client, m.client_id)), s, now)
    if draft is None or not draft.same_as(m):
        _cancel(db, m)  # the next plan_due writes a new one if it is still needed
    elif draft.needs_approval and m.approved_at is None:
        m.status = "pending_approval"  # the sending mode became stricter
    else:
        m.status = "sending"
    db.commit()
    return m if m.status == "sending" else None


def mark_sent(db: Session, m: Message, now: datetime) -> None:
    """The provider took it: one try used for each work it asked about. Safe to call twice."""
    if m.status != "sending":
        return
    m.status, m.sent_at = "sent", now
    for f in m.follow_ups:
        # If a reply came while it was being sent, the adviser already has the follow-up.
        if f.state in ("active", "promised"):
            follow_up_service.reminder_sent(db, f, now)
    audit_service.record(db, "agent", "message.sent", "message", m.id)
    db.commit()


def _chased(db: Session, client_ids: list[int]) -> list[FollowUp]:
    rows = select(FollowUp).join(FollowUp.work).where(Work.client_id.in_(client_ids), Work.status == "open")
    rows = rows.where(FollowUp.state.in_(["active", "promised"])).order_by(FollowUp.id)
    return [f for f in db.scalars(rows) if rules.papers_missing(f.work)]


def _is_due(f: FollowUp, now: datetime) -> bool:
    return f.next_action_at is not None and f.next_action_at <= now


def _clients_due(db: Session, now: datetime) -> list[int]:
    rows = (
        select(Work.client_id)
        .join(FollowUp, FollowUp.work_id == Work.id)
        .join(Client, Client.id == Work.client_id)
        .where(
            FollowUp.state.in_(["active", "promised"]),
            FollowUp.next_action_at <= now,
            Work.status == "open",
            Client.archived_at.is_(None),
            Client.reminders_paused.is_(False),
        )
    )
    return list(db.scalars(rows.distinct().order_by(Work.client_id)))


def _asked_as_one(db: Session, client: Client) -> list[Client]:
    """The client, and linked clients whose messages reach the same person. Always in the same order."""
    return sorted([client, *link_service.asked_together(db, client)], key=lambda c: c.id)


def _hand_over(db: Session, people: list[Client], now: datetime) -> None:
    """What a reminder cannot solve goes to the adviser."""
    by_id = {c.id: c for c in people if not c.reminders_paused}
    for f in _chased(db, list(by_id)):
        if not _is_due(f, now):
            continue
        client = by_id[f.work.client_id]
        if f.tries_used >= f.max_tries:
            follow_up_service.needs_adviser(db, f, "silent")
        elif not client.message_permission:
            follow_up_service.needs_adviser(db, f, "no_permission")
        elif not link_service.receiver(client):
            follow_up_service.needs_adviser(db, f, "no_contact")
    db.flush()


def _draft(db: Session, people: list[Client], s: ReminderSettings, now: datetime) -> _Draft | None:
    """What this person should be asked right now, or None when nothing is due.

    Once one work is due the others come along, so the client gets one message and not one each day.
    Promised papers stay out until their day, and so does work that has used all its tries.
    """
    able = {
        c.id: c
        for c in people
        if c.message_permission
        and not c.reminders_paused
        and c.archived_at is None
        and link_service.receiver(c)
    }
    asked = [
        f
        for f in _chased(db, list(able))
        if f.tries_used < f.max_tries and (f.state == "active" or _is_due(f, now))
    ]
    if not any(_is_due(f, now) for f in asked):
        return None
    client = able[min(f.work.client_id for f in asked)]
    return _Draft(
        client=client,
        channel=client.preferred_channel,
        receiver=link_service.receiver(client) or "",
        text=missing_papers_message(db, client, {f.work_id for f in asked}).text,
        follow_ups=asked,
        needs_approval=any(rules.needs_approval(f, able[f.work.client_id], s) for f in asked),
    )


def _write(db: Session, people: list[Client], s: ReminderSettings, now: datetime) -> Message | None:
    earlier = _messages_to(db, people)
    today = datetime.combine(now.astimezone(DHAKA).date(), time(), DHAKA)
    if any(m.status == "sending" or (m.sent_at is not None and m.sent_at >= today) for m in earlier):
        return None  # had one today, or one that may have gone out
    draft = _draft(db, people, s, now)
    for m in earlier:
        if m.status in _UNSENT:
            if draft is not None and draft.same_as(m):
                return None  # already waiting
            _cancel(db, m)
    if draft is None:
        return None
    db.flush()  # frees the cancelled message's key first
    m = Message(
        client_id=draft.client.id,
        channel=draft.channel,
        receiver=draft.receiver,
        text=draft.text,
        status="pending_approval" if draft.needs_approval else "approved",
        once_key=f"reminder:{people[0].id}:{today.date().isoformat()}",
        follow_ups=draft.follow_ups,
    )
    db.add(m)
    db.flush()
    audit_service.record(db, "agent", "message.written", "message", m.id, new={"status": m.status})
    return m


def _messages_to(db: Session, people: list[Client]) -> list[Message]:
    rows = (
        select(Message)
        .join(Message.follow_ups)
        .join(FollowUp.work)
        .where(Work.client_id.in_([c.id for c in people]), Message.status != "cancelled")
    )
    return list(db.scalars(rows.distinct()))


def _cancel(db: Session, m: Message, who: audit_service.Who = "system") -> None:
    m.status, m.once_key = "cancelled", None
    audit_service.record(db, who, "message.cancelled", "message", m.id)
