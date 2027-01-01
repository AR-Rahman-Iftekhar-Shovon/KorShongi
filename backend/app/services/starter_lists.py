"""Starter kinds of work and papers. Sources and how sure each one is:
docs/research/bangladesh-tax-work-and-papers.md. A practising adviser must check them before real use.
"""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.paper import Paper
from app.models.work_type import WorkType, WorkTypePaper
from app.services import audit_service

PAPERS: dict[str, tuple[str, str]] = {
    "nid": ("জাতীয় পরিচয়পত্র (NID)", "National ID (NID)"),
    "tin_certificate": ("TIN সনদ", "TIN certificate"),
    "last_return": ("গত বছরের রিটার্ন ও প্রাপ্তিস্বীকার", "Last year's return and acknowledgement"),
    "salary_statement": ("বেতনের বিবরণী", "Salary statement"),
    "bank_statement": ("ব্যাংক স্টেটমেন্ট", "Bank statement"),
    "tax_paid_proof": ("কাটা বা জমা দেওয়া করের প্রমাণ", "Proof of tax deducted or paid"),
    "investment_proof": (
        "বিনিয়োগের প্রমাণ (সঞ্চয়পত্র, DPS, বীমা, শেয়ার, যাকাত)",
        "Investment proof (savings certificate, DPS, insurance, shares, zakat)",
    ),
    "savings_interest": ("সঞ্চয়পত্রের মুনাফার সনদ", "Savings certificate interest certificate"),
    "rent_agreement": ("ভাড়ার চুক্তিপত্র", "Rent agreement"),
    "holding_tax_receipt": ("হোল্ডিং ট্যাক্সের রশিদ", "Holding tax receipt"),
    "land_tax_receipt": ("ভূমি উন্নয়ন করের রশিদ (দাখিলা)", "Land tax receipt (dakhila)"),
    "house_loan_interest": ("গৃহঋণের সুদের বিবরণী", "House loan interest statement"),
    "insurance_premium": ("বাড়ির বীমার প্রিমিয়াম রশিদ", "House insurance premium receipt"),
    "professional_income": ("পেশাগত আয়ের বিবরণী", "Statement of professional income"),
    "income_statement": ("আয়-ব্যয়ের হিসাব", "Income statement"),
    "balance_sheet": ("ব্যালান্স শিট", "Balance sheet"),
    "capital_gain": ("জমি, ফ্ল্যাট বা শেয়ার বিক্রির কাগজ", "Papers of land, flat or share sale"),
    "dividend": ("লভ্যাংশের সনদ", "Dividend warrant"),
    "tax_free_income": ("করমুক্ত আয়ের প্রমাণ", "Proof of tax-free income"),
    "assets_and_expenses": (
        "সম্পদ, দায় ও জীবনযাত্রার ব্যয়ের তথ্য",
        "Assets, liabilities and living expenses",
    ),
    "audited_accounts": ("নিরীক্ষিত আর্থিক বিবরণী", "Audited financial statements"),
    "computation_sheet": ("আয় গণনার শিট", "Income computation sheet"),
    "trial_balance": ("ট্রায়াল ব্যালান্স ও লেজার", "Trial balance and ledgers"),
    "partnership_deed": ("অংশীদারি চুক্তিপত্র", "Partnership deed"),
    "company_papers": (
        "মেমোরেন্ডাম, আর্টিকেলস ও ইনকরপোরেশন সনদ",
        "Memorandum, articles and certificate of incorporation",
    ),
    "payments_and_deductions": ("পরিশোধ ও কাটা করের তালিকা", "List of payments and tax deducted"),
    "deposit_challans": ("কর জমার চালান", "Tax deposit challans"),
    "supplier_psr": ("সরবরাহকারীর রিটার্ন জমার প্রমাণ (PSR)", "Suppliers' proof of return submission (PSR)"),
    "sales_invoices": ("বিক্রির চালান (মূসক-৬.৩)", "Sales invoices (Mushak 6.3)"),
    "purchase_invoices": ("ক্রয়ের চালান (মূসক-৬.৩)", "Purchase invoices (Mushak 6.3)"),
    "sales_book": ("বিক্রয় হিসাব বই", "Sales book"),
    "purchase_book": ("ক্রয় হিসাব বই", "Purchase book"),
    "bill_of_entry": ("বিল অব এন্ট্রি", "Bill of entry"),
    "treasury_deposit": ("ট্রেজারি জমার কপি", "Treasury deposit copy"),
    "utility_bills": (
        "গ্যাস, পানি, বিদ্যুৎ, ব্যাংক ও বীমার বিল",
        "Gas, water, electricity, bank and insurance bills",
    ),
    "vat_deduction_certificate": ("উৎসে ভ্যাট কাটার সনদ (মূসক-৬.৬)", "VAT deduction certificate (Mushak 6.6)"),
    "bank_account_details": ("ব্যাংক হিসাবের তথ্য", "Bank account details"),
    "khatian": ("খতিয়ান", "Khatian (land record)"),
    "holding_bill": ("হোল্ডিং ট্যাক্সের বিল", "Holding tax bill"),
    "ownership_deed": ("মালিকানার দলিল", "Ownership deed"),
    "last_trade_licence": ("আগের ট্রেড লাইসেন্স", "Previous trade licence"),
    "photo": ("পাসপোর্ট সাইজের ছবি", "Passport size photo"),
    "fire_environment": ("ফায়ার লাইসেন্স ও পরিবেশ ছাড়পত্র", "Fire licence and environmental clearance"),
    "commercial_invoice": ("কমার্শিয়াল ইনভয়েস", "Commercial invoice"),
    "packing_list": ("প্যাকিং লিস্ট", "Packing list"),
    "transport_document": ("বিল অব লেডিং বা এয়ারওয়ে বিল", "Bill of lading or airway bill"),
    "import_export_registration": ("আমদানি বা রপ্তানি নিবন্ধন সনদ", "Import or export registration certificate"),
}

_RENT = ("বাড়ি ভাড়ার আয় থাকলে", "If there is rent income")
_BUSINESS = ("ব্যবসা থাকলে", "If there is a business")
_FIRST_TIME = ("প্রথমবার হলে", "First time only")
_IMPORT = ("আমদানি থাকলে", "If goods or services are imported")
_COMPANY = ("কোম্পানি হলে", "If a company")
_FIRM = ("অংশীদারি হলে", "If a partnership")

# key, Bangla name, English name, repeats, [usual paper key | (paper key, when)]
_Entry = str | tuple[str, tuple[str, str]]
WORK_TYPES: list[tuple[str, str, str, str, list[_Entry]]] = [
    (
        "income_tax_individual",
        "আয়কর (ব্যক্তি)",
        "Income tax (individual)",
        "yearly",
        [
            "bank_statement",
            "tax_paid_proof",
            "investment_proof",
            "assets_and_expenses",
            "last_return",
            ("salary_statement", ("চাকরি করলে", "If employed")),
            ("income_statement", _BUSINESS),
            ("balance_sheet", _BUSINESS),
            ("professional_income", ("ডাক্তার, উকিল বা পেশাজীবী হলে", "If a doctor, lawyer or similar")),
            ("rent_agreement", _RENT),
            ("holding_tax_receipt", _RENT),
            ("land_tax_receipt", _RENT),
            ("house_loan_interest", _RENT),
            ("insurance_premium", _RENT),
            ("savings_interest", ("সঞ্চয়পত্র থাকলে", "If there are savings certificates")),
            ("dividend", ("শেয়ারের লভ্যাংশ থাকলে", "If there is dividend income")),
            ("capital_gain", ("জমি, ফ্ল্যাট বা শেয়ার বিক্রি করলে", "If land, a flat or shares were sold")),
            ("tax_free_income", ("করমুক্ত আয় থাকলে", "If there is tax-free income")),
            ("nid", _FIRST_TIME),
            ("tin_certificate", _FIRST_TIME),
        ],
    ),
    (
        "income_tax_company",
        "আয়কর (কোম্পানি)",
        "Income tax (company)",
        "yearly",
        [
            "audited_accounts",
            "computation_sheet",
            "bank_statement",
            "trial_balance",
            "tax_paid_proof",
            "last_return",
            ("company_papers", _FIRST_TIME),
            ("tin_certificate", _FIRST_TIME),
        ],
    ),
    (
        "income_tax_firm",
        "আয়কর (অংশীদারি ফার্ম)",
        "Income tax (partnership firm)",
        "yearly",
        [
            "computation_sheet",
            "income_statement",
            "balance_sheet",
            "bank_statement",
            "tax_paid_proof",
            "last_return",
            ("audited_accounts", ("টার্নওভার বা মূলধন বড় হলে", "If turnover or capital is large")),
            ("partnership_deed", _FIRST_TIME),
            ("tin_certificate", _FIRST_TIME),
        ],
    ),
    (
        "tds_return",
        "উৎসে কর রিটার্ন (TDS)",
        "Withholding tax return (TDS)",
        "quarterly",
        ["payments_and_deductions", "deposit_challans", "supplier_psr"],
    ),
    (
        "vat_return",
        "ভ্যাট রিটার্ন",
        "VAT return",
        "monthly",
        [
            "sales_invoices",
            "purchase_invoices",
            "sales_book",
            "purchase_book",
            "utility_bills",
            (
                "vat_deduction_certificate",
                ("ক্রেতা উৎসে ভ্যাট কাটলে", "If customers deducted VAT"),
            ),
            ("bill_of_entry", _IMPORT),
            ("treasury_deposit", _IMPORT),
        ],
    ),
    (
        "vat_registration",
        "ভ্যাট নিবন্ধন (BIN)",
        "VAT registration (BIN)",
        "once",
        ["bank_account_details"],
    ),
    (
        "land_tax",
        "ভূমি উন্নয়ন কর",
        "Land development tax",
        "yearly",
        ["khatian", "land_tax_receipt", ("nid", _FIRST_TIME)],
    ),
    (
        "holding_tax",
        "হোল্ডিং ট্যাক্স",
        "Holding tax",
        "yearly",
        [
            "holding_bill",
            "holding_tax_receipt",
            ("ownership_deed", ("নতুন হোল্ডিং বা নাম বদল হলে", "New holding or change of name")),
        ],
    ),
    (
        "trade_licence",
        "ট্রেড লাইসেন্স",
        "Trade licence",
        "yearly",
        [
            "last_trade_licence",
            "holding_tax_receipt",
            "rent_agreement",
            ("nid", _FIRST_TIME),
            ("photo", _FIRST_TIME),
            ("partnership_deed", _FIRM),
            ("company_papers", _COMPANY),
            ("tin_certificate", _COMPANY),
            ("fire_environment", ("কারখানা হলে", "If a factory")),
        ],
    ),
    (
        "customs",
        "আমদানি-রপ্তানি (কাস্টমস)",
        "Import and export (customs)",
        "once",
        [
            "commercial_invoice",
            "packing_list",
            "transport_document",
            "import_export_registration",
            ("bill_of_entry", _IMPORT),
        ],
    ),
]


def add_starter_lists(db: Session) -> int:
    """Add the starter kinds that are not there yet. Existing ones keep the adviser's edits."""
    papers = {p.key: p for p in db.scalars(select(Paper).where(Paper.key.is_not(None)))}
    have = set(db.scalars(select(WorkType.key).where(WorkType.key.is_not(None))))
    position = db.scalar(select(func.max(WorkType.position))) or 0
    added = 0
    for key, name_bn, name_en, repeats, entries in WORK_TYPES:
        if key in have:
            continue
        position += 1
        work_type = WorkType(key=key, name_bn=name_bn, name_en=name_en, repeats=repeats, position=position)
        for i, entry in enumerate(entries):
            paper_key, when = (entry, None) if isinstance(entry, str) else entry
            if paper_key not in papers:
                bn, en = PAPERS[paper_key]
                papers[paper_key] = Paper(key=paper_key, name_bn=bn, name_en=en)
            when_bn, when_en = when or ("", "")
            work_type.papers.append(
                WorkTypePaper(
                    paper=papers[paper_key], position=i, usual=when is None, when_bn=when_bn, when_en=when_en
                )
            )
        db.add(work_type)
        db.flush()
        audit_service.record(db, "system", "work_type.created", "work_type", work_type.id, new={"key": key})
        added += 1
    db.commit()
    return added
