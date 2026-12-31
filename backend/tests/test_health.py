import base64

import pytest
from fastapi.testclient import TestClient

from app.api.v1 import health as health_module
from app.core.config import DEV_DATABASE_URL, Settings
from app.db.session import database_is_reachable
from app.main import create_app


def test_health_reports_ok_and_sending_off_by_default(monkeypatch):
    monkeypatch.setattr(health_module, "database_is_reachable", lambda: True)
    body = TestClient(create_app()).get("/api/v1/health").json()
    assert body["status"] == "ok"
    assert body["database"] == "ok"
    assert body["sending_enabled"] is False


def test_health_still_answers_when_database_is_down(monkeypatch):
    monkeypatch.setattr(health_module, "database_is_reachable", lambda: False)
    res = TestClient(create_app()).get("/api/v1/health")
    assert res.status_code == 200
    assert res.json()["status"] == "degraded"
    assert res.json()["database"] == "unavailable"


def test_sending_cannot_be_enabled_outside_production():
    with pytest.raises(ValueError):
        Settings(env="development", outbound_sending_enabled=True)


def test_production_refuses_the_development_database():
    with pytest.raises(ValueError):
        Settings(env="production", database_url=DEV_DATABASE_URL)
    own_key = base64.b64encode(b"k" * 32).decode()
    prod_db = "postgresql+pg8000://u:p@db/prod"
    assert Settings(env="production", database_url=prod_db, field_key=own_key).env == "production"


def test_production_refuses_the_development_encryption_key():
    with pytest.raises(ValueError):
        Settings(env="production", database_url="postgresql+pg8000://u:p@db/prod")


def test_encryption_key_must_be_32_bytes():
    for bad in ("", "not base64!", base64.b64encode(b"short").decode()):
        with pytest.raises(ValueError):
            Settings(field_key=bad)


@pytest.mark.skipif(not database_is_reachable(), reason="local PostgreSQL not running (docker compose up)")
def test_local_database_is_reachable():
    assert database_is_reachable()
