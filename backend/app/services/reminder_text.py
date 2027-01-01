"""The text that asks a client for missing papers. Copied by hand today; later reminders use it too.

Says only what is missing. No legal dates, no tax advice, and never the adviser's private notes.
"""

import re
from dataclasses import dataclass, field

from sqlalchemy.orm import Session

from app.models.client import Client
from app.models.work import Work
from app.services import link_service, work_service

_MONTHS = {
    "bn": "জানুয়ারি ফেব্রুয়ারি মার্চ এপ্রিল মে জুন জুলাই আগস্ট সেপ্টেম্বর অক্টোবর নভেম্বর ডিসেম্বর".split(),
    "en": "January February March April May June July August September October November December".split(),
}
_BANGLA_DIGITS = str.maketrans("0123456789", "০১২৩৪৫৬৭৮৯")
_WORDS = {
    "bn": {
        "hello": "প্রিয় {name},",
        "one": "নিচের কাগজটি এখনো পাইনি।",
        "many": "নিচের কাগজগুলো এখনো পাইনি।",
        "one_of": "{client}-এর নিচের কাগজটি এখনো পাইনি।",
        "many_of": "{client}-এর নিচের কাগজগুলো এখনো পাইনি।",
        "online": "সুবিধামতো পাঠিয়ে দেবেন।",
        "office": "সুবিধামতো অফিসে নিয়ে আসবেন।",
        "thanks": "ধন্যবাদ।",
    },
    "en": {
        "hello": "Dear {name},",
        "one": "We have not received the paper below yet.",
        "many": "We have not received the papers below yet.",
        "one_of": "We have not received the paper below for {client} yet.",
        "many_of": "We have not received the papers below for {client} yet.",
        "online": "Please send what is missing when you can.",
        "office": "Please bring what is missing to the office when you can.",
        "thanks": "Thank you.",
    },
}


@dataclass
class MissingPapersMessage:
    text: str  # empty when nothing is missing
    missing_count: int
    also_for: list[str] = field(default_factory=list)  # linked clients whose papers are in it too


def period_text(repeats: str, period: str, language: str) -> str:
    """ "2026-12" as "December 2026", "2026-Q4" as "October-December 2026", "2026-27" as it is."""
    months = _MONTHS[language]
    text = period
    if repeats == "monthly" and (m := re.fullmatch(r"(\d{4})-(\d{2})", period)):
        text = f"{months[int(m[2]) - 1]} {m[1]}"
    elif repeats == "quarterly" and (m := re.fullmatch(r"(\d{4})-Q([1-4])", period)):
        last = int(m[2]) * 3
        text = f"{months[last - 3]}-{months[last - 1]} {m[1]}"
    return text.translate(_BANGLA_DIGITS) if language == "bn" else text


def _name(bn: str, en: str, language: str) -> str:
    return (bn or en) if language == "bn" else (en or bn)


def _work_lines(work: Work, language: str) -> list[str]:
    title = _name(work.work_type.name_bn, work.work_type.name_en, language)
    heading = ", ".join(filter(None, [title, period_text(work.repeats, work.period, language), work.label]))
    lines = [heading]
    for i in work_service.missing_items(work):
        note = f" ({i.note})" if i.note else ""
        lines.append(f"- {_name(i.name_bn, i.name_en, language)}{note}")
    return lines


def _asked_for(db: Session, client: Client, only: set[int] | None) -> list[Work]:
    return [
        w
        for w in work_service.list_works(db, client)
        if w.status == "open" and work_service.missing_items(w) and (only is None or w.id in only)
    ]


def missing_papers_message(db: Session, client: Client, only: set[int] | None = None) -> MissingPapersMessage:
    """One message for everything missing in all open works, in the client's language.

    Papers of linked clients come along when the same person gets their messages, so they are asked once.
    `only` limits it to these works: a reminder leaves out what was promised for later.
    """
    works = _asked_for(db, client, only)
    if not works:
        return MissingPapersMessage("", 0)
    linked = [(c, w) for c in link_service.asked_together(db, client) if (w := _asked_for(db, c, only))]
    everyone = [(client, works), *linked]
    count = sum(len(work_service.missing_items(w)) for _, theirs in everyone for w in theirs)
    words = _WORDS[client.language]
    main = next((c for c in client.contacts if c.is_main), None)
    name = (main.name if main else "") or client.name
    # A relative or an employee may look after several people's papers, so say whose these are.
    asked = ("one" if count == 1 else "many") + ("" if linked or name == client.name else "_of")
    blocks = [
        words["hello"].format(name=name),
        f"{words[asked].format(client=client.name)} {words[client.papers_by]}",
        *(
            # With several clients in one message, every work says whose it is.
            (f"{c.name}: " if linked else "") + "\n".join(_work_lines(w, client.language))
            for c, theirs in everyone
            for w in theirs
        ),
        words["thanks"],
    ]
    return MissingPapersMessage("\n\n".join(blocks), count, [c.name for c, _ in linked])
