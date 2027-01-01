"""Single import point for all models, used by Alembic autogenerate. Add each new model module here."""

from app.db.base import Base
from app.models.audit_log import AuditLog
from app.models.client import Client
from app.models.client_group import ClientGroup
from app.models.contact import Contact
from app.models.login_session import LoginSession
from app.models.original_paper import OriginalPaper
from app.models.paper import Paper
from app.models.payment import Payment
from app.models.required_item import RequiredItem
from app.models.user import User
from app.models.work import Work
from app.models.work_type import WorkType, WorkTypePaper

__all__ = [
    "AuditLog",
    "Base",
    "Client",
    "ClientGroup",
    "Contact",
    "LoginSession",
    "OriginalPaper",
    "Paper",
    "Payment",
    "RequiredItem",
    "User",
    "Work",
    "WorkType",
    "WorkTypePaper",
]
