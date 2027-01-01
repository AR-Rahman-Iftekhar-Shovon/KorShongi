import pytest
from sqlalchemy import select

from app.models.work_type import WorkType
from app.services import client_service, starter_lists, work_service
from app.services.client_service import ClientData, ContactData
from app.services.reminder_text import missing_papers_message, period_text
from app.services.work_service import ItemData, WorkData
from tests.conftest import requires_db


@pytest.mark.parametrize(
    ("repeats", "period", "bn", "en"),
    [
        ("monthly", "2026-12", "ডিসেম্বর ২০২৬", "December 2026"),
        ("quarterly", "2026-Q4", "অক্টোবর-ডিসেম্বর ২০২৬", "October-December 2026"),
        ("yearly", "2026-27", "২০২৬-২৭", "2026-27"),
        ("once", "", "", ""),
    ],
)
def test_period_in_words(repeats, period, bn, en):
    assert (period_text(repeats, period, "bn"), period_text(repeats, period, "en")) == (bn, en)


@pytest.fixture
def types(db):
    starter_lists.add_starter_lists(db)
    return {t.key: t for t in db.scalars(select(WorkType)).unique()}


def make(db, language, **kw):
    data = ClientData(name="Rahim Traders", language=language, private_notes="Pays late", **kw)
    return client_service.create_client(db, data)


@requires_db
def test_one_message_covers_all_open_works_and_only_missing_papers(db, types):
    c = make(db, "en", contacts=[ContactData(name="Abdur Rahim", phone="01700000001", is_main=True)])
    land = work_service.create_work(
        db, c, types["land_tax"], WorkData(period="2026-27", label="Savar plot", notes="Ask his brother")
    )
    work_service.set_item_status(db, land, land.items[1], "received")
    vat = [
        ItemData(name_en="Sales book", note="all shops"),
        ItemData(name_bn="ক্রয় বই"),
        ItemData(name_en="Extra"),
    ]
    vat_work = work_service.create_work(db, c, types["vat_return"], WorkData(period="2026-12", items=vat))
    work_service.set_item_status(db, vat_work, vat_work.items[2], "not_needed")
    cancelled = work_service.create_work(db, c, types["holding_tax"], WorkData(period="2026-27"))
    work_service.cancel_work(db, cancelled)

    message = missing_papers_message(db, c)
    assert message.missing_count == 3
    assert (
        message.text
        == """Dear Abdur Rahim,

We have not received the papers below for Rahim Traders yet. Please send what is missing when you can.

Land development tax, 2026-27, Savar plot
- Khatian (land record)

VAT return, December 2026
- Sales book (all shops)
- ক্রয় বই

Thank you."""
    )


@requires_db
def test_bangla_message_for_one_paper_without_a_contact(db, types):
    c = make(db, "bn")
    work_service.create_work(db, c, types["vat_registration"], WorkData())
    assert (
        missing_papers_message(db, c).text
        == """প্রিয় Rahim Traders,

নিচের কাগজটি এখনো পাইনি। সুবিধামতো পাঠিয়ে দেবেন।

ভ্যাট নিবন্ধন (BIN)
- ব্যাংক হিসাবের তথ্য

ধন্যবাদ।"""
    )


@requires_db
def test_client_who_brings_papers_is_asked_to_bring_them(db, types):
    son = ContactData(name="করিম", role="ছেলে", phone="01700000001", is_main=True)
    c = make(db, "bn", papers_by="office", preferred_channel="sms", contacts=[son])
    work_service.create_work(db, c, types["vat_registration"], WorkData())
    lines = missing_papers_message(db, c).text.split("\n")
    assert lines[0] == "প্রিয় করিম,"
    assert lines[2] == "Rahim Traders-এর নিচের কাগজটি এখনো পাইনি। সুবিধামতো অফিসে নিয়ে আসবেন।"


@requires_db
def test_message_api(api, db, types):
    c = make(db, "bn")
    url = f"/api/v1/clients/{c.id}/missing-papers-message"
    assert api.get(url).json() == {"text": "", "missing_count": 0, "also_for": []}
    work_service.create_work(db, c, types["land_tax"], WorkData(period="2026-27"))
    assert api.get(url).json()["missing_count"] == 2
    assert api.get("/api/v1/clients/9999/missing-papers-message").status_code == 404
    api.cookies.clear()
    assert api.get(url).status_code == 401
