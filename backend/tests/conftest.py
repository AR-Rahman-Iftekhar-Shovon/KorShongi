"""Tests use a separate database (korshongi_test) so development data is never touched."""

import os

from app.core.config import DEV_DATABASE_URL

TEST_DATABASE_URL = DEV_DATABASE_URL.rsplit("/", 1)[0] + "/korshongi_test"
os.environ["KORSHONGI_ENV"] = "test"
os.environ["KORSHONGI_DATABASE_URL"] = TEST_DATABASE_URL

import pytest  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402

from app.core.config import get_settings  # noqa: E402
from app.db import session as db_session  # noqa: E402
from app.db.models import Base  # noqa: E402


def _ensure_test_database() -> bool:
    admin = create_engine(DEV_DATABASE_URL.rsplit("/", 1)[0] + "/postgres", isolation_level="AUTOCOMMIT")
    try:
        with admin.connect() as conn:
            if not conn.scalar(text("SELECT 1 FROM pg_database WHERE datname = 'korshongi_test'")):
                conn.execute(text("CREATE DATABASE korshongi_test"))
        return True
    except Exception:
        return False
    finally:
        admin.dispose()


get_settings.cache_clear()
db_session.get_engine.cache_clear()
db_session._session_factory.cache_clear()
DB_AVAILABLE = _ensure_test_database()

requires_db = pytest.mark.skipif(not DB_AVAILABLE, reason="PostgreSQL not running (docker compose up)")


@pytest.fixture
def db():
    """Fresh tables for each test."""
    engine = db_session.get_engine()
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with db_session._session_factory()() as s:
        yield s
