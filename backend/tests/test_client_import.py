import io
from datetime import date

import pytest
from fastapi.testclient import TestClient
from openpyxl import Workbook, load_workbook
from sqlalchemy import func, select

from app.main import create_app
from app.models.audit_log import AuditLog
from app.models.client import Client
from app.services import client_import_service, client_service, client_sheet
from app.services.client_import_service import ImportRow
from app.services.client_service import ClientData
from app.services.client_sheet import guess_field, read_sheet
from app.services.errors import InvalidData
from tests.conftest import requires_db


def excel(*rows, more=None):
    book = Workbook()
    for r in rows:
        book.active.append(r)
    for title, extra in (more or {}).items():
        ws = book.create_sheet(title)
        for r in extra:
            ws.append(r)
    out = io.BytesIO()
    book.save(out)
    return out.getvalue()


def code(call, *args, **kw):
    with pytest.raises(InvalidData) as e:
        call(*args, **kw)
    return e.value.code


def check(db, *rows):
    return client_import_service.check_rows(db, [ImportRow(**r) for r in rows])


@pytest.mark.parametrize(
    ("heading", "field"),
    [
        ("Name of Client", "name"), ("নাম", "name"), ("Assessee", "name"), ("Business Name", "business_name"),
        ("প্রতিষ্ঠানের নাম", "business_name"), ("Proprietor's Name", "person"), ("মালিকের নাম", "person"),
        ("Mobile No.", "phone"), ("মোবাইল নম্বর", "phone"),
        ("E-mail Address", "email"), ("Mailing address", "address"),
        ("E-TIN", "tin"), ("ETIN No", "tin"), ("TIN/NID", "tin"), ("Meeting", None),
        ("BIN", "bin"), ("Cabinet", None),
        ("Cancelled", None), ("SL", None), ("ক্রমিক", None), ("Type of business", "type"), ("মন্তব্য", "notes"),
    ],
)  # fmt: skip
def test_headings_are_recognised(heading, field):
    assert guess_field(heading) == field


def test_excel_with_a_title_numbers_and_empty_lines():
    sheet = read_sheet(
        excel(
            ["Client list of Mahmud and Co."],
            ["SL", "Name", "Mobile", "TIN", "BIN", "Since", None],
            [1, "Rahim Traders", 1711000000, 123456789012.0, 2345678901, date(2026, 7, 1), None],
            [None] * 7,
            [2, "করিম স্টোর", "০১৮১১-২২২৩৩৩", None, "0023456780101", None, None],
        )
    )
    assert [c.field for c in sheet.columns] == [None, "name", "phone", "tin", "bin", None]
    assert sheet.rows == [
        ["1", "Rahim Traders", "1711000000", "123456789012", "0002345678901", "2026-07-01"],
        ["2", "করিম স্টোর", "০১৮১১-২২২৩৩৩", "", "0023456780101", ""],
    ]


@pytest.mark.parametrize("heading", ["NBR Password", "পাসওয়ার্ড", "PIN", "e-return pass"])
def test_passwords_are_never_read(heading):
    sheet = read_sheet(excel(["Name", heading], ["Rahim", "secret-123"]))
    assert sheet.columns[1].secret and sheet.columns[1].field is None
    assert sheet.rows == [["Rahim", ""]]


def test_list_without_headings_keeps_its_first_line():
    sheet = read_sheet(excel(["Rahim Company", "01711000000"], ["Karim", "01811000000"]))
    assert [c.heading for c in sheet.columns] == ["", ""] and len(sheet.rows) == 2


def test_list_of_businesses_only_uses_them_as_clients():
    sheet = read_sheet(excel(["Business name", "Phone"], ["Rahim Traders", "01711000000"]))
    assert sheet.columns[0].field == "name"


def test_second_mobile_column_counts_but_a_second_name_does_not():
    sheet = read_sheet(excel(["Name", "Mobile", "Mobile 2", "Father's name"], ["A", "1", "2", "B"]))
    assert [c.field for c in sheet.columns] == ["name", "phone", "phone", None]


def test_another_sheet_can_be_chosen():
    content = excel(["Name"], ["Rahim"], more={"Companies": [["Name"], ["Shapla Ltd"]], "Empty": []})
    assert read_sheet(content).sheets == ["Sheet", "Companies"]
    assert read_sheet(content, "Companies").rows == [["Shapla Ltd"]]


@pytest.mark.parametrize("encoding", ["utf-8-sig", "utf-16"])
def test_csv(encoding):
    sheet = read_sheet("নাম;ফোন\nকরিম;01711000000\n".encode(encoding))
    assert [c.field for c in sheet.columns] == ["name", "phone"] and sheet.rows == [["করিম", "01711000000"]]


def test_files_that_cannot_be_used(monkeypatch):
    assert code(read_sheet, b"\xd0\xcf\x11\xe0 old excel") == "old_or_locked_excel"
    assert code(read_sheet, b"PK not really a zip") == "cannot_read_file"
    assert code(read_sheet, b"\xff\xd8\xff\xe0 a photo \x00\x01") == "cannot_read_file"
    assert code(read_sheet, b"") == "empty_file"
    assert code(read_sheet, excel(["Name", "Phone"])) == "empty_file"
    monkeypatch.setattr(client_sheet, "MAX_ROWS", 2)
    assert code(read_sheet, excel(["Name"], ["A"], ["B"], ["C"])) == "too_many_rows"
    monkeypatch.setattr(client_sheet, "MAX_UNPACKED_BYTES", 10)
    assert code(read_sheet, excel(["Name"], ["A"])) == "file_too_big"


@pytest.mark.parametrize("language", ["bn", "en"])
def test_every_heading_of_our_own_template_is_recognised(language):
    ws = load_workbook(io.BytesIO(client_sheet.template(language))).active
    assert [guess_field(c.value) for c in ws[1]] == [
        "name", "business_name", "person", "phone", "email", "tin", "bin", "address", "type", "notes",
    ]  # fmt: skip
    assert ws["D2"].number_format == "@"


@requires_db
def test_every_mistake_in_a_row_is_found_at_once(db):
    bad, good = check(
        db,
        {"phone": "0171", "email": "x", "tin": "12", "bin": "1", "address": "a" * 1001},
        {"name": "Rahim", "type": "Private Ltd. Company"},
    )
    assert bad.errors == {
        "name": "name_required",
        "phone": "invalid_phone",
        "email": "invalid_email",
        "tin": "invalid_tin",
        "bin": "invalid_bin",
        "address": "too_long",
    }
    assert good.errors == {} and good.type == "company"


@requires_db
def test_clients_who_are_there_already_are_pointed_out(db):
    contact = {"phone": "01711000000"}
    client_service.create_client(db, ClientData(name="Rahim Traders", tin="123456789012", contacts=[contact]))
    rows = check(
        db,
        {"name": "rahim  TRADERS"},
        {"name": "Other name", "tin": "123456789012"},
        {"name": "Rahim Traders", "tin": "999999999999"},  # a different person with the same name
        {"name": "Karim", "phone": "1711000000"},
        {"name": "Karim"},
    )
    assert [(r.same_as, r.same_in_list) for r in rows] == [
        ("Rahim Traders", False),
        ("Rahim Traders", False),
        (None, False),
        (None, False),
        ("Karim", True),
    ]
    assert rows[3].shares_with == "Rahim Traders" and rows[3].phones == ["+8801711000000"]


@requires_db
def test_import_saves_each_client_like_the_form_does(db):
    row = ImportRow(
        name="করিম স্টোর",
        person="Karim",
        phone="1711000000, 01811-000000",
        email="K@example.com",
        type="একক মালিকানা",
    )
    assert client_import_service.import_clients(db, [row, ImportRow(name="Moyna Begum")]) == 2
    karim, moyna = db.scalars(select(Client).order_by(Client.id)).all()
    assert karim.type == "proprietorship" and not karim.message_permission
    assert [(c.name, c.phone, c.email, c.is_main) for c in karim.contacts] == [
        ("Karim", "+8801711000000", "k@example.com", True),
        ("Karim", "+8801811000000", None, False),
    ]
    assert moyna.contacts == []
    assert (
        db.scalar(select(func.count()).select_from(AuditLog).where(AuditLog.action == "client.created")) == 2
    )


@requires_db
def test_one_wrong_row_adds_nobody(db):
    rows = [ImportRow(name="Rahim"), ImportRow(name="Karim", tin="12")]
    with pytest.raises(InvalidData) as e:
        client_import_service.import_clients(db, rows)
    assert (e.value.code, e.value.field) == ("invalid_tin", "rows.1.tin")
    assert db.scalar(select(func.count()).select_from(Client)) == 0


@requires_db
def test_import_api(api, monkeypatch):
    url = "/api/v1/clients/import"
    content = excel(["Name", "Phone"], ["Rahim", 1711000000])
    sheet = api.post(f"{url}/read", content=content).json()
    assert [c["field"] for c in sheet["columns"]] == ["name", "phone"]
    rows = {"rows": [{"name": "Rahim", "phone": sheet["rows"][0][1]}]}
    assert api.post(f"{url}/check", json=rows).json()[0]["errors"] == {}
    assert api.post(url, json=rows).json() == {"added": 1}
    assert api.post(f"{url}/check", json=rows).json()[0]["same_as"] == "Rahim"
    assert api.post(url, json={"rows": [{"name": "A", "password": "x"}]}).status_code == 422
    assert api.get(f"{url}/template?lang=bn").content[:2] == b"PK"
    monkeypatch.setattr(client_sheet, "MAX_BYTES", 10)
    assert api.post(f"{url}/read", content=content).json()["detail"] == "file_too_big"
    anonymous = TestClient(create_app())
    assert anonymous.post(f"{url}/read", content=content).status_code == 401
    assert anonymous.post(url, json=rows).status_code == 401
