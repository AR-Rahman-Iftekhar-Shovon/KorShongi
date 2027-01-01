"""Reads the adviser's own client list, an Excel or CSV file, into plain text rows (S-08).

The file is read in memory and never stored. Columns that look like passwords are emptied before anything
leaves this module: the app has no place for NBR passwords.
"""

import csv
import io
import re
import unicodedata
import zipfile
from dataclasses import dataclass
from datetime import date, datetime
from typing import Any, Literal

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font

from app.services.errors import InvalidData

SheetField = Literal[
    "name", "business_name", "person", "phone", "email", "tin", "bin", "address", "type", "notes"
]
MAX_BYTES = 5 * 1024 * 1024
MAX_UNPACKED_BYTES = 100 * 1024 * 1024
MAX_ROWS = 2000
MAX_COLUMNS = 40
_HEADER_SEARCH_ROWS = 10
# Several columns may hold these, such as "Mobile" and "Mobile 2". The others have one column each.
REPEATABLE = ("phone", "email", "address", "notes")

# Looked for in the heading, in this order, so "business name" is tried before "name".
_HEADINGS: list[tuple[SheetField, tuple[str, ...]]] = [
    ("email", ("email", "e-mail", "ইমেইল", "ই-মেইল")),
    ("phone", (
        "phone", "mobile", "cell", "contact no", "contact number", "whatsapp",
        "ফোন", "মোবাইল", "যোগাযোগ নম্বর", "যোগাযোগের নম্বর",
    )),
    ("tin", ("tin", "etin", "টিন", "টিআইএন")),
    ("bin", ("bin", "বিন", "বিআইএন", "vat reg")),
    ("address", ("address", "ঠিকানা")),
    ("email", ("mail", "মেইল")),
    ("type", ("type", "category", "ধরন", "ধরণ")),
    ("notes", ("note", "remark", "comment", "নোট", "মন্তব্য")),
    ("person", ("contact person", "proprietor", "owner", "যোগাযোগের মানুষ", "মালিক", "প্রোপাইটর")),
    ("business_name", (
        "business", "company", "firm", "shop", "organi", "trade name",
        "ব্যবসা", "প্রতিষ্ঠান", "দোকান", "কোম্পানি",
    )),
    ("name", ("name", "client", "assessee", "নাম", "ক্লায়েন্ট", "করদাতা")),
]  # fmt: skip
_SECRET = re.compile(
    unicodedata.normalize("NFC", r"pass\s*word|passwd|\bpass\b|\bpwd\b|\bpin\b|পাসওয়ার্ড|পাসোয়ার্ড|পিন")
)

TEMPLATE_HEADINGS: dict[str, list[str]] = {
    "bn": [
        "ক্লায়েন্টের নাম", "ব্যবসার নাম", "যোগাযোগের মানুষ", "ফোন", "ইমেইল",
        "TIN", "BIN", "ঠিকানা", "ধরন", "নোট",
    ],
    "en": [
        "Client name", "Business name", "Contact person", "Phone", "Email",
        "TIN", "BIN", "Address", "Type", "Note",
    ],
}  # fmt: skip


@dataclass
class Column:
    heading: str  # "" when the sheet has no heading row
    field: SheetField | None  # the best guess; the adviser can change it
    secret: bool = False


@dataclass
class Sheet:
    sheets: list[str]  # every sheet with something in it
    sheet: str
    columns: list[Column]
    rows: list[list[str]]


def _tidy(heading: str) -> str:
    # NFC, because য় can be typed as one character or two that look the same.
    text = unicodedata.normalize("NFC", heading)
    return " ".join(re.sub(r"[_.:/()]+", " ", text).lower().split())


def _mentions(text: str, word: str) -> bool:
    if not word.isascii():
        return unicodedata.normalize("NFC", word) in text
    # Latin words start at a word's beginning ("cell" is not in "cancelled"); TIN and BIN stand alone.
    return (
        re.search(rf"\b{re.escape(word)}" + (r"\b" if word in ("tin", "etin", "bin") else ""), text)
        is not None
    )


def guess_field(heading: str) -> SheetField | None:
    text = _tidy(heading)
    return next((field for field, words in _HEADINGS if any(_mentions(text, w) for w in words)), None)


def _heading_score(row: list[Any]) -> int:
    """How many different fields a row names. A row with a number or an email in it is a client."""
    cells = [_text(v) for v in row]
    if any("@" in c or len(re.findall(r"\d", c)) >= 6 for c in cells):
        return 0
    return len({guess_field(c) for c in cells} - {None})


def _text(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        return str(int(value))  # Excel keeps every number as 123456789012.0
    if isinstance(value, datetime | date):
        return value.isoformat()[:10]
    return str(value).strip()


def _from_excel(content: bytes, wanted: str | None) -> tuple[list[str], str, list[list[Any]]]:
    try:
        with zipfile.ZipFile(io.BytesIO(content)) as z:
            if sum(i.file_size for i in z.infolist()) > MAX_UNPACKED_BYTES:
                raise InvalidData("file_too_big", "file")
        book = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
        found: dict[str, list[list[Any]]] = {}
        for ws in book.worksheets:
            ws.reset_dimensions()  # some programs write a wrong size into the file
            rows: list[list[Any]] = []
            for r in ws.iter_rows(max_col=MAX_COLUMNS, values_only=True):
                if any(_text(v) for v in r):
                    rows.append(list(r))
                    if len(rows) > MAX_ROWS + _HEADER_SEARCH_ROWS:
                        break
            if rows:
                found[ws.title] = rows
    except InvalidData:
        raise
    except Exception as e:  # a damaged file fails in many different ways inside the library
        raise InvalidData("cannot_read_file", "file") from e
    if not found:
        raise InvalidData("empty_file", "file")
    sheet = wanted if wanted in found else next(iter(found))
    return list(found), sheet, found[sheet]


def _from_csv(content: bytes) -> list[list[Any]]:
    try:
        text = content.decode("utf-16" if content[:2] in (b"\xff\xfe", b"\xfe\xff") else "utf-8-sig")
        if "\x00" in text:
            raise InvalidData("cannot_read_file", "file")
        first = text.partition("\n")[0]
        delimiter = max(",;\t", key=first.count)
        rows = [r[:MAX_COLUMNS] for r in csv.reader(io.StringIO(text), delimiter=delimiter)]
    except (UnicodeDecodeError, csv.Error) as e:
        raise InvalidData("cannot_read_file", "file") from e
    rows = [r for r in rows if any(v.strip() for v in r)]
    if not rows:
        raise InvalidData("empty_file", "file")
    return rows


def read_sheet(content: bytes, wanted: str | None = None) -> Sheet:
    if len(content) > MAX_BYTES:
        raise InvalidData("file_too_big", "file")
    if content[:4] == b"\xd0\xcf\x11\xe0":  # .xls, or an .xlsx locked with a password
        raise InvalidData("old_or_locked_excel", "file")
    if content[:2] == b"PK":
        sheets, sheet, raw = _from_excel(content, wanted)
    else:
        sheets, sheet, raw = [""], "", _from_csv(content)

    # Titles often stand above the real headings, so take the row that names the most fields.
    scores = [_heading_score(r) for r in raw[:_HEADER_SEARCH_ROWS]]
    best = max(range(len(scores)), key=lambda i: scores[i])
    has_headings = scores[best] >= 2 or (scores[best] == 1 and best == 0)
    headings = [_text(v) for v in raw[best]] if has_headings else []
    data = raw[best + 1 :] if has_headings else raw
    if not data:
        raise InvalidData("empty_file", "file")
    if len(data) > MAX_ROWS:
        raise InvalidData("too_many_rows", "file")

    width = max(len(r) for r in [*data, headings])
    headings += [""] * (width - len(headings))
    columns: list[Column] = []
    for h in headings:
        secret = bool(_SECRET.search(_tidy(h)))
        field = None if secret else guess_field(h)
        if field not in REPEATABLE and any(c.field == field for c in columns):
            field = None
        columns.append(Column(h, field, secret))
    # A list of businesses only: the business is the client.
    if not any(c.field == "name" for c in columns):
        for c in columns:
            if c.field in ("business_name", "person"):
                c.field = "name"
                break

    def cell(value: Any, c: Column) -> str:
        if c.secret:
            return ""
        text = _text(value)
        # Typed as a number, a BIN loses the zeros in front of it.
        if c.field == "bin" and isinstance(value, int | float) and re.fullmatch(r"\d{9,12}", text):
            return text.zfill(13)
        return text

    rows = [
        [cell(v, c) for v, c in zip([*r, *[None] * (width - len(r))], columns, strict=True)] for r in data
    ]
    # Columns with nothing in them only make the next step longer.
    keep = [i for i, c in enumerate(columns) if c.secret or any(r[i] for r in rows)]
    return Sheet(
        sheets=sheets,
        sheet=sheet,
        columns=[columns[i] for i in keep],
        rows=[[r[i] for i in keep] for r in rows],
    )


def template(language: Literal["bn", "en"]) -> bytes:
    """An empty list to fill in, for an adviser who has none yet."""
    book = Workbook()
    ws = book.active
    ws.append(TEMPLATE_HEADINGS[language])
    for i, cell in enumerate(ws[1]):
        cell.font = Font(bold=True)
        ws.column_dimensions[cell.column_letter].width = 24
        if i in (3, 5, 6):  # phone, TIN and BIN as text, so Excel keeps the zeros in front
            for row in range(2, 502):
                ws.cell(row, i + 1).number_format = "@"
    ws.freeze_panes = "A2"
    out = io.BytesIO()
    book.save(out)
    return out.getvalue()
