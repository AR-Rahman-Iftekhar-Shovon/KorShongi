"""Adds many clients from the adviser's own list (S-08). Every row goes through the same rules as the form."""

import re
import unicodedata
from collections.abc import Callable
from dataclasses import dataclass, field

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.client import Client
from app.models.contact import Contact
from app.services import client_service
from app.services.audit_service import Who
from app.services.client_service import ClientData, ClientType, ContactData
from app.services.contact_details import normalize_bin, normalize_email, normalize_phone, normalize_tin
from app.services.errors import InvalidData

_LIMITS = {"name": 200, "business_name": 200, "person": 200, "address": 1000, "notes": 10_000}
_TYPES: list[tuple[ClientType, tuple[str, ...]]] = [
    ("partnership", ("partner", "অংশীদার")),
    ("proprietorship", ("propriet", "একক", "মালিকানা")),
    ("company", ("company", "ltd", "limited", "কোম্পানি", "লিমিটেড")),
    ("individual", ("individual", "person", "salar", "ব্যক্তি", "চাকরি")),
]


class ImportRow(BaseModel):
    """One line of the list, as text. Unknown fields are refused, as in the client form."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(default="", max_length=20_000)
    business_name: str = Field(default="", max_length=20_000)
    person: str = Field(default="", max_length=20_000)
    phone: str = Field(default="", max_length=20_000)
    email: str = Field(default="", max_length=20_000)
    tin: str = Field(default="", max_length=20_000)
    bin: str = Field(default="", max_length=20_000)
    address: str = Field(default="", max_length=20_000)
    type: str = Field(default="", max_length=20_000)
    notes: str = Field(default="", max_length=20_000)


@dataclass
class RowCheck:
    type: ClientType
    errors: dict[str, str] = field(default_factory=dict)  # field -> error code
    phones: list[str] = field(default_factory=list)  # as they will be saved
    same_as: str | None = None  # most likely this client again
    same_in_list: bool = False  # ... from higher up in this same list
    shares_with: str | None = None  # another client with the same phone or email


def _split(text: str) -> list[str]:
    """ "01711000000, 01811000000" is two numbers."""
    return [p.strip() for p in re.split(r"[,;/\n]", text) if p.strip()]


def _phone(raw: str) -> str:
    # Typed as a number, Excel drops the zero in front of 01711000000.
    digits = re.sub(r"[\s\-().]", "", raw)
    return normalize_phone("0" + digits if re.fullmatch(r"[1১][3-9৩-৯]\d{8}", digits) else raw)


def _type(text: str) -> ClientType:
    words = unicodedata.normalize("NFC", text).lower()
    if not words:
        return "individual"
    return next(
        (t for t, parts in _TYPES if any(unicodedata.normalize("NFC", p) in words for p in parts)), "other"
    )


def _name_key(name: str) -> str:
    return " ".join(unicodedata.normalize("NFC", name).casefold().split())


def _read(row: ImportRow) -> tuple[ClientData | None, RowCheck]:
    check = RowCheck(type=_type(row.type))

    def clean(name: str, normalize: Callable[[str], str], values: list[str]) -> list[str]:
        try:
            return list(dict.fromkeys(normalize(v) for v in values))
        except ValueError as e:
            check.errors[name] = str(e)
            return []

    if not row.name:
        check.errors["name"] = "name_required"
    for name, limit in _LIMITS.items():
        if len(getattr(row, name)) > limit:
            check.errors[name] = "too_long"
    tin = clean("tin", normalize_tin, [row.tin] if row.tin else [])
    bin_ = clean("bin", normalize_bin, [row.bin] if row.bin else [])
    phones = clean("phone", _phone, _split(row.phone))
    emails = clean("email", normalize_email, _split(row.email))
    check.phones = phones
    people = max(len(phones), len(emails), 1 if row.person else 0)
    if people > 20:
        check.errors["phone" if len(phones) > 20 else "email"] = "too_long"
    if check.errors:
        return None, check
    data = ClientData(
        name=row.name,
        business_name=row.business_name,
        type=check.type,
        address=row.address,
        tin=tin[0] if tin else "",
        bin=bin_[0] if bin_ else "",
        private_notes=row.notes,
        contacts=[
            ContactData(
                name=row.person,
                phone=phones[i] if i < len(phones) else "",
                email=emails[i] if i < len(emails) else "",
            )
            for i in range(people)
        ],
    )
    return data, check


@dataclass
class _Known:
    name: str
    tin: str
    bin: str
    in_list: bool


def check_rows(db: Session, rows: list[ImportRow]) -> list[RowCheck]:
    """What is wrong with each row, and which clients look like they are there already. Saves nothing."""
    known = [
        _Known(name, tin or "", bin_ or "", False)
        for name, tin, bin_ in db.execute(select(Client.name, Client.tin, Client.bin).order_by(Client.id))
    ]
    by_name: dict[str, list[_Known]] = {}
    by_number: dict[str, _Known] = {}

    def remember(k: _Known) -> None:
        by_name.setdefault(_name_key(k.name), []).append(k)
        for kind, number in (("tin", k.tin), ("bin", k.bin)):
            if number:
                by_number.setdefault(f"{kind}:{number}", k)

    for k in known:
        remember(k)
    used: dict[str, str] = {}
    for name, phone, email in db.execute(
        select(Client.name, Contact.phone, Contact.email).join(Contact, Contact.client_id == Client.id)
    ):
        for value in (phone, email):
            if value:
                used.setdefault(value, name)

    checks = []
    for row in rows:
        data, check = _read(row)
        checks.append(check)
        if data is None:
            continue
        # Two people can share a name. Different TINs prove they are different.
        namesake = next(
            (
                k
                for k in by_name.get(_name_key(data.name), [])
                if not (k.tin and data.tin and k.tin != data.tin)
                and not (k.bin and data.bin and k.bin != data.bin)
            ),
            None,
        )
        same = by_number.get(f"tin:{data.tin}") or by_number.get(f"bin:{data.bin}") or namesake
        if same:
            check.same_as, check.same_in_list = same.name, same.in_list
        values = [v for c in data.contacts for v in (c.phone, c.email) if v]
        if not same:
            check.shares_with = next((used[v] for v in values if v in used), None)
        for v in values:
            used.setdefault(v, data.name)
        if not same:
            remember(_Known(data.name, data.tin, data.bin, True))
    return checks


def import_clients(db: Session, rows: list[ImportRow], who: Who = "adviser") -> int:
    """Add them all, or none if any row is wrong. Nobody gets messages until the adviser ticks permission."""
    clients = []
    for i, row in enumerate(rows):
        data, check = _read(row)
        if data is None:
            name, code = next(iter(check.errors.items()))
            raise InvalidData(code, f"rows.{i}.{name}")
        clients.append(data)
    return len(client_service.create_clients(db, clients, who))
