import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, text

from app.core.crypto import decrypt, encrypt
from app.main import create_app
from app.models.audit_log import AuditLog
from app.services import client_service
from app.services.client_service import ClientData
from app.services.contact_details import normalize_bin, normalize_email, normalize_phone, normalize_tin
from app.services.errors import InvalidData
from tests.conftest import requires_db

TIN = "123456789012"
BIN = "0012345670101"


@pytest.mark.parametrize(
    "raw",
    ["01711000000", "01711-000000", "+880 1711 000000", "8801711000000", "008801711000000", "০১৭১১০০০০০০"],
)
def test_bangladeshi_mobiles_become_one_format(raw):
    assert normalize_phone(raw) == "+8801711000000"


def test_other_phones():
    assert normalize_phone("02-55667788") == "+880255667788"
    assert normalize_phone("+44 20 7946 0958") == "+442079460958"
    for bad in ["0171100000", "017110000001", "01211000000", "hello", "12345", "+"]:
        with pytest.raises(ValueError, match="invalid_phone"):
            normalize_phone(bad)


def test_email_tin_bin():
    assert normalize_email(" Karim@Example.COM ") == "karim@example.com"
    assert normalize_tin("1234 5678 9012") == TIN
    assert normalize_bin("001234567-0101") == BIN
    for bad in ["karim", "a@b", "a b@example.com", "a@x.com, b@x.com"]:
        with pytest.raises(ValueError, match="invalid_email"):
            normalize_email(bad)
    with pytest.raises(ValueError, match="invalid_tin"):
        normalize_tin("12345")
    with pytest.raises(ValueError, match="invalid_bin"):
        normalize_bin(TIN)


def test_encryption_round_trip_never_repeats():
    assert decrypt(encrypt(TIN)) == TIN
    assert encrypt(TIN) != encrypt(TIN)
    with pytest.raises(ValueError):
        decrypt(TIN)


def make(db, name="Rahim Traders", **kw):
    kw.setdefault("contacts", [{"name": "Rahim", "phone": "01711000000"}])
    return client_service.create_client(db, ClientData(name=name, **kw))


def names(db, **kw):
    return [c.name for c in client_service.list_clients(db, **kw).items]


def audit(db):
    return list(db.scalars(select(AuditLog).order_by(AuditLog.id)))


@requires_db
def test_tin_and_bin_are_encrypted_in_the_database_and_masked_in_the_audit_log(db):
    c = make(db, tin=TIN, bin=BIN)
    raw = db.execute(text("SELECT tin, bin FROM clients")).one()
    assert TIN not in raw.tin and BIN not in raw.bin
    db.expire_all()
    assert (c.tin, c.bin) == (TIN, BIN)
    assert audit(db)[0].new["tin"] == "********9012"

    # Same last four digits: the mask is equal, but the change must still be logged.
    client_service.update_client(db, c, ClientData(name=c.name, tin="999999999012", bin=BIN))
    assert "tin" in audit(db)[1].new
    assert "999999999012" not in str(audit(db)[1].new)


@requires_db
def test_first_contact_becomes_main_and_two_mains_are_refused(db):
    c = make(db, contacts=[{"phone": "01711000000"}, {"name": "Accountant", "email": "acc@example.com"}])
    assert [p.is_main for p in c.contacts] == [True, False]
    assert c.contacts[0].name == "Rahim Traders"
    with pytest.raises(InvalidData) as e:
        make(
            db,
            contacts=[{"phone": "01711000001", "is_main": True}, {"phone": "01711000002", "is_main": True}],
        )
    assert e.value.code == "only_one_main_contact"


@requires_db
@pytest.mark.parametrize(
    ("kw", "code", "field"),
    [
        ({"name": "  "}, "name_required", "name"),
        ({"tin": "123"}, "invalid_tin", "tin"),
        ({"contacts": [{"phone": "01711000000"}, {"phone": "123"}]}, "invalid_phone", "contacts.1.phone"),
        ({"contacts": [{"role": "Owner"}]}, "contact_needs_name", "contacts.0.name"),
    ],
)
def test_bad_data_names_the_field_and_saves_nothing(db, kw, code, field):
    with pytest.raises(InvalidData) as e:
        make(db, **kw)
    assert (e.value.code, e.value.field) == (code, field)
    assert client_service.list_clients(db).total == 0


@requires_db
def test_edit_keeps_adds_and_removes_contacts_and_logs_only_changes(db):
    c = make(
        db, contacts=[{"name": "Owner", "phone": "01711000000"}, {"name": "Old", "phone": "01711000001"}]
    )
    owner_id = c.contacts[0].id
    data = {
        "name": "Rahim Traders",
        "contacts": [
            {"id": owner_id, "name": "Owner", "phone": "01811000000"},
            {"name": "New", "email": "new@example.com"},
        ],
    }
    client_service.update_client(db, c, ClientData(**data))
    db.expire_all()
    assert [(p.name, p.phone) for p in c.contacts] == [("Owner", "+8801811000000"), ("New", None)]
    assert c.contacts[0].id == owner_id
    assert set(audit(db)[1].new) == {"contacts"}

    # Saving the same data again is not a change.
    data["contacts"][1]["id"] = c.contacts[1].id
    client_service.update_client(db, c, ClientData(**data))
    assert len(audit(db)) == 2


@requires_db
def test_failed_edit_changes_nothing_and_foreign_contacts_are_refused(db):
    a = make(db)
    b = make(db, "Karim Store", contacts=[{"phone": "01811000000"}])
    with pytest.raises(InvalidData):
        client_service.update_client(
            db,
            a,
            ClientData(
                name="Changed", contacts=[{"id": a.contacts[0].id, "phone": "01911000000"}, {"phone": "bad"}]
            ),
        )
    with pytest.raises(InvalidData) as e:
        client_service.update_client(
            db, a, ClientData(name="X", contacts=[{"id": b.contacts[0].id, "phone": "01911000000"}])
        )
    assert e.value.code == "unknown_contact"
    db.expire_all()
    assert (a.name, a.contacts[0].phone) == ("Rahim Traders", "+8801711000000")


@requires_db
def test_search_by_name_business_contact_phone_and_email(db):
    make(db, business_name="Rice wholesale")
    make(db, "করিম স্টোর", contacts=[{"name": "Karim", "phone": "01811222333", "email": "karim@example.com"}])
    assert names(db, q="rahim") == ["Rahim Traders"]
    assert names(db, q="RICE") == ["Rahim Traders"]
    for q in ["করিম", "karim", "01811-222", "০১৮১১", "+8801811222333", "222333", "@example.com"]:
        assert names(db, q=q) == ["করিম স্টোর"], q
    # % and _ are plain text, not wildcards.
    assert names(db, q="%") == [] and names(db, q="_") == []


@requires_db
def test_archive_hides_and_restore_brings_back(db):
    c = make(db)
    client_service.set_archived(db, c, True)
    client_service.set_archived(db, c, True)
    assert names(db) == [] and names(db, archived=True) == ["Rahim Traders"]
    client_service.set_archived(db, c, False)
    assert names(db) == ["Rahim Traders"]
    assert [a.action for a in audit(db)] == ["client.created", "client.archived", "client.restored"]


@requires_db
def test_shared_phone_is_allowed_but_reported(db):
    a = make(db)
    b = make(db, "Karim Store", contacts=[{"phone": "+8801711000000"}])
    assert [(s.client_id, s.value) for s in client_service.shared_details(db, b)] == [
        (a.id, "+8801711000000")
    ]
    assert client_service.shared_details(db, make(db, "No contacts", contacts=[])) == []


@requires_db
def test_api_create_list_edit_archive(api):
    body = {"name": "Rahim Traders", "type": "company", "tin": TIN, "contacts": [{"phone": "01711000000"}]}
    created = api.post("/api/v1/clients", json=body)
    assert created.status_code == 201 and created.json()["tin"] == TIN
    url = f"/api/v1/clients/{created.json()['id']}"

    listed = api.get("/api/v1/clients", params={"type": "company"}).json()
    assert listed["total"] == 1 and listed["items"][0]["main_contact"]["phone"] == "+8801711000000"
    assert "tin" not in listed["items"][0]
    assert api.get("/api/v1/clients", params={"type": "individual"}).json()["total"] == 0

    assert api.put(url, json={**body, "name": "Rahim & Sons"}).json()["name"] == "Rahim & Sons"
    assert api.post(f"{url}/archive").json()["archived"] is True
    assert api.get("/api/v1/clients").json()["total"] == 0
    assert api.post(f"{url}/restore").json()["archived"] is False


@requires_db
def test_api_paging_errors_and_unknown_fields(api):
    for n in ("C", "a", "B"):
        api.post("/api/v1/clients", json={"name": n})
    page = api.get("/api/v1/clients", params={"limit": 2, "offset": 1}).json()
    assert page["total"] == 3 and [c["name"] for c in page["items"]] == ["B", "C"]

    bad = api.post("/api/v1/clients", json={"name": "X", "tin": "1"})
    assert bad.status_code == 422 and bad.json() == {"detail": "invalid_tin", "field": "tin"}
    assert api.post("/api/v1/clients", json={"name": "X", "nbr_password": "secret"}).status_code == 422
    assert api.get("/api/v1/clients/99999").status_code == 404


@requires_db
def test_api_needs_login(db):
    anonymous = TestClient(create_app())
    assert anonymous.get("/api/v1/clients").status_code == 401
    assert anonymous.post("/api/v1/clients", json={"name": "X"}).status_code == 401
    assert anonymous.get("/api/v1/clients/1").status_code == 401


@requires_db
def test_client_who_is_not_online_gets_reminders_on_a_relatives_number(api):
    body = {
        "name": "Moyna Begum",
        "preferred_channel": "sms",
        "papers_by": "office",
        "message_permission": True,
        "contacts": [
            {"name": "Moyna Begum"},  # no phone of their own
            {"name": "Karim", "role": "Son", "phone": "01711000000", "is_main": True},
        ],
    }
    made = api.post("/api/v1/clients", json=body)
    assert made.status_code == 201
    saved = made.json()
    assert (saved["preferred_channel"], saved["papers_by"], saved["message_permission"]) == (
        "sms",
        "office",
        True,
    )
    assert [(c["name"], c["phone"]) for c in saved["contacts"]] == [
        ("Moyna Begum", None),
        ("Karim", "+8801711000000"),
    ]
    assert api.get("/api/v1/clients").json()["items"][0]["main_contact"]["name"] == "Karim"


@requires_db
@pytest.mark.parametrize(
    ("channel", "contacts", "error", "field"),
    [
        ("sms", [{"name": "A"}], "receiver_needs_phone", "contacts.0.phone"),
        (
            "whatsapp",
            [{"phone": "01711000000"}, {"email": "a@example.com", "is_main": True}],
            "receiver_needs_phone",
            "contacts.1.phone",
        ),
        ("email", [{"phone": "01711000000"}], "receiver_needs_email", "contacts.0.email"),
        ("sms", [], "receiver_needs_phone", "contacts"),
    ],
)
def test_reminders_need_somewhere_to_go(api, channel, contacts, error, field):
    body = {"name": "A", "preferred_channel": channel, "contacts": contacts}
    refused = api.post("/api/v1/clients", json={**body, "message_permission": True})
    assert refused.status_code == 422 and refused.json() == {"detail": error, "field": field}
    # Without permission nothing is sent, so the number can be added later.
    assert api.post("/api/v1/clients", json=body).status_code == 201
