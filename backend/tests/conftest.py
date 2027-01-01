"""Tests use a separate database (korshongi_test) so development data is never touched.

To run parts of the suite side by side, give each its own: KORSHONGI_TEST_DB=korshongi_test_b
"""

import os

from app.core.config import DEV_DATABASE_URL

TEST_DATABASE = os.environ.get("KORSHONGI_TEST_DB", "korshongi_test")
assert TEST_DATABASE.startswith("korshongi_test") and TEST_DATABASE.isidentifier()
TEST_DATABASE_URL = DEV_DATABASE_URL.rsplit("/", 1)[0] + "/" + TEST_DATABASE
os.environ["KORSHONGI_ENV"] = "test"
os.environ["KORSHONGI_DATABASE_URL"] = TEST_DATABASE_URL

import pyotp  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402

from app.core.config import get_settings  # noqa: E402
from app.db import session as db_session  # noqa: E402
from app.db.models import Base  # noqa: E402
from app.main import create_app  # noqa: E402
from app.services import auth_service  # noqa: E402


def _ensure_test_database() -> bool:
    admin = create_engine(DEV_DATABASE_URL.rsplit("/", 1)[0] + "/postgres", isolation_level="AUTOCOMMIT")
    try:
        with admin.connect() as conn:
            if not conn.scalar(
                text("SELECT 1 FROM pg_database WHERE datname = :name"), {"name": TEST_DATABASE}
            ):
                conn.execute(text(f"CREATE DATABASE {TEST_DATABASE}"))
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


@pytest.fixture(scope="session")
def tables():
    """Build the tables once per run; emptying them for each test is much faster than rebuilding."""
    engine = db_session.get_engine()
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    return ", ".join(t.name for t in Base.metadata.sorted_tables)


@pytest.fixture
def db(tables):
    """Empty tables for each test."""
    with db_session.get_engine().begin() as conn:
        conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
    with db_session._session_factory()() as s:
        yield s


@pytest.fixture
def api(db):
    """A logged-in API client."""
    account = auth_service.create_adviser(db, "mahmud", "Mahmud", "correct horse battery")
    code = pyotp.TOTP(account.user.totp_secret).now()
    client = TestClient(create_app())
    client.post(
        "/api/v1/auth/login", json={"username": "mahmud", "password": "correct horse battery", "code": code}
    )
    return client
