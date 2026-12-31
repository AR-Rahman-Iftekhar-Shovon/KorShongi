"""Made-up clients for development, so screens are not empty. Never real people."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.client import Client
from app.services import client_service
from app.services.client_service import ClientData

# name, business, type, channel, message permission, contact name, role, phone, email
_CLIENTS = [
    ("Rahim Traders", "Rice wholesale", "proprietorship", "whatsapp", True, "Abdur Rahim", "Owner", 1, ""),
    ("Karim Store", "Grocery", "proprietorship", "whatsapp", True, "Karim Mia", "Owner", 2, ""),
    ("Shapla Garments Ltd", "Garments", "company", "email", True, "Nasrin Akter", "Accountant", 3, "shapla"),
    (
        "Dhaka Tiles House",
        "Tiles and sanitary",
        "partnership",
        "whatsapp",
        True,
        "Jamal Uddin",
        "Partner",
        4,
        "",
    ),
    (
        "Green Leaf Restaurant",
        "Restaurant",
        "company",
        "email",
        True,
        "Tanvir Hasan",
        "Manager",
        5,
        "greenleaf",
    ),
    ("মোল্লা ফার্মেসি", "ওষুধের দোকান", "proprietorship", "whatsapp", False, "সেলিম মোল্লা", "মালিক", 6, ""),
    ("Farhana Islam", "", "individual", "whatsapp", True, "Farhana Islam", "", 7, "farhana"),
    ("Bismillah Electronics", "Electronics", "proprietorship", "whatsapp", False, "Habib", "Owner", 8, ""),
    ("রফিকুল ইসলাম", "", "individual", "email", True, "রফিকুল ইসলাম", "", None, "rafiqul"),
    ("Old Town Printing", "Printing press", "partnership", "whatsapp", False, "Babul", "Partner", 10, ""),
]


def add_demo_clients(db: Session) -> int:
    if get_settings().env == "production":
        raise ValueError("Demo clients are for development only.")
    if db.scalar(select(Client.id).limit(1)) is not None:
        raise ValueError("There are clients already. Demo clients are only added to an empty list.")
    for name, business, type_, channel, allowed, person, role, number, mailbox in _CLIENTS:
        contact = {
            "name": person,
            "role": role,
            "phone": f"0170000{number:04d}" if number else "",
            "email": f"{mailbox}@example.com" if mailbox else "",
        }
        client = client_service.create_client(
            db,
            ClientData.model_validate(
                {
                    "name": name,
                    "business_name": business,
                    "type": type_,
                    "preferred_channel": channel,
                    "message_permission": allowed,
                    "contacts": [contact],
                }
            ),
            who="system",
        )
    client_service.set_archived(db, client, True, who="system")  # the last one, to have something archived
    return len(_CLIENTS)
