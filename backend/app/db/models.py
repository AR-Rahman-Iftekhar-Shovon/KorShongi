"""Single import point for all models, used by Alembic autogenerate. Add each new model module here."""

from app.db.base import Base

__all__ = ["Base"]
