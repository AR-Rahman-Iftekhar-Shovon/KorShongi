"""The fixed rules of follow-ups: when, how urgent, and who must approve. No database and no AI."""

from datetime import date, datetime, time, timedelta
from typing import Literal

from app.core.clock import DHAKA
from app.models.client import Client
from app.models.follow_up import FollowUp
from app.models.reminder_settings import ReminderSettings
from app.models.work import Work

Status = Literal[
    "draft",
    "waiting",
    "partly_received",
    "promised",
    "needs_adviser",
    "ready_to_check",
    "closed",
    "paused",
    "cancelled",
]
Priority = Literal["red", "orange", "yellow", "green"]


def sending_allowed(at: datetime, s: ReminderSettings) -> bool:
    """Inside working hours in Dhaka, and not on a day off."""
    local = at.astimezone(DHAKA)
    return local.weekday() not in s.days_off and s.start_hour <= local.hour < s.end_hour


def next_allowed(at: datetime, s: ReminderSettings) -> datetime:
    """`at` itself when sending is allowed then, otherwise the next opening time."""
    if sending_allowed(at, s):
        return at
    local = at.astimezone(DHAKA)
    for days in range(8):
        opening = opening_time(local.date() + timedelta(days=days), s)
        if opening > at and sending_allowed(opening, s):
            return opening
    raise ValueError("Every day is a day off.")


def opening_time(day: date, s: ReminderSettings) -> datetime:
    return datetime.combine(day, time(s.start_hour), DHAKA)


def papers_missing(work: Work) -> bool:
    return any(i.status == "missing" for i in work.items)


def status(f: FollowUp) -> Status:
    if f.work.status != "open":
        return "closed" if f.work.status == "closed" else "cancelled"
    missing = papers_missing(f.work)
    # An unread reply still needs the adviser when every paper is in. The other reasons are then settled.
    if f.state == "needs_adviser" and (missing or f.reason == "replied"):
        return "needs_adviser"
    if not missing:
        return "ready_to_check"
    if f.state == "active":
        return "partly_received" if any(i.status == "received" for i in f.work.items) else "waiting"
    return f.state  # type: ignore[return-value]


def priority(work: Work, s: ReminderSettings, today: date) -> Priority:
    """The colour from the requirements, with or without a follow-up. No target date: never late."""
    if work.follow_up is not None and status(work.follow_up) == "needs_adviser":
        return "red"
    if not papers_missing(work) or work.target_date is None:
        return "green"
    left = (work.target_date - today).days
    if left <= s.red_days:
        return "red"
    if left <= s.orange_days:
        return "orange"
    return "yellow" if left <= s.yellow_days else "green"


def needs_approval(f: FollowUp, client: Client, s: ReminderSettings) -> bool:
    """Whether the adviser must see the next message first. The most specific sending mode wins."""
    mode = f.sending_mode or client.sending_mode or s.sending_mode
    return mode == "approve_each" or (mode == "approve_once" and f.approved_at is None)
