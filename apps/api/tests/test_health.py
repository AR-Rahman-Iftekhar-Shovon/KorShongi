import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def test_health_reports_ok_and_sending_off_by_default():
    res = TestClient(create_app()).get("/api/v1/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["sending_enabled"] is False


def test_sending_cannot_be_enabled_outside_production():
    with pytest.raises(ValueError):
        Settings(env="development", outbound_sending_enabled=True)
    assert Settings(env="production", outbound_sending_enabled=True).outbound_sending_enabled
