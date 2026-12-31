"""Single import point for all models, used by Alembic autogenerate. Add each new model module here."""

from app.db.base import Base
from app.models.audit_log import AuditLog
from app.models.client import Client
from app.models.contact import Contact
from app.models.login_session import LoginSession
from app.models.user import User

__all__ = ["AuditLog", "Base", "Client", "Contact", "LoginSession", "User"]
