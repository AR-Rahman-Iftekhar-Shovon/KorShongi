from datetime import UTC, datetime, timedelta

import pyotp
import pytest
from fastapi.testclient import TestClient

from app.api.deps import SESSION_COOKIE
from app.core.security import hash_password, verify_password, verify_totp
from app.main import create_app
from app.services import auth_service
from tests.conftest import requires_db

PASSWORD = "correct horse battery"


def test_password_hash_round_trip():
    h = hash_password(PASSWORD)
    assert h.startswith("scrypt$") and PASSWORD not in h
    assert verify_password(PASSWORD, h)
    assert not verify_password("wrong password", h)
    assert not verify_password(PASSWORD, "garbage")


def test_totp_accepts_only_current_six_digit_codes():
    secret = pyotp.random_base32()
    assert verify_totp(secret, pyotp.TOTP(secret).now())
    assert not verify_totp(secret, "12345")
    assert not verify_totp(secret, "abcdef")


@pytest.fixture
def account(db):
    return auth_service.create_adviser(db, "Mahmud", "Mahmud", PASSWORD)


def code_for(account) -> str:
    return pyotp.TOTP(account.user.totp_secret).now()


@requires_db
def test_only_one_adviser_and_password_length(db, account):
    with pytest.raises(ValueError):
        auth_service.create_adviser(db, "second", "Second", PASSWORD)
    assert account.totp_uri.startswith("otpauth://totp/")


@requires_db
def test_short_password_is_refused(db):
    with pytest.raises(ValueError):
        auth_service.create_adviser(db, "mahmud", "Mahmud", "short")


@requires_db
def test_login_needs_password_and_code(db, account):
    with pytest.raises(auth_service.AuthError):
        auth_service.login(db, "mahmud", PASSWORD, "000000")
    with pytest.raises(auth_service.AuthError):
        auth_service.login(db, "mahmud", "wrong password", code_for(account))
    result = auth_service.login(db, "MAHMUD", PASSWORD, code_for(account))
    assert auth_service.user_for_token(db, result.token)[0].id == account.user.id


@requires_db
def test_account_locks_after_repeated_failures(db, account):
    for _ in range(5):
        with pytest.raises(auth_service.AuthError):
            auth_service.login(db, "mahmud", "wrong password", "000000")
    with pytest.raises(auth_service.AuthError) as e:
        auth_service.login(db, "mahmud", PASSWORD, code_for(account))
    assert e.value.code == "locked"
    later = datetime.now(UTC) + timedelta(minutes=16)
    assert auth_service.login(db, "mahmud", PASSWORD, code_for(account), now=later).token


@requires_db
def test_expired_and_revoked_sessions_are_rejected(db, account):
    r = auth_service.login(db, "mahmud", PASSWORD, code_for(account))
    assert auth_service.user_for_token(db, r.token, now=datetime.now(UTC) + timedelta(days=31)) is None
    auth_service.logout(db, r.session)
    assert auth_service.user_for_token(db, r.token) is None


@requires_db
def test_api_login_cookie_me_devices_logout(db, account):
    client = TestClient(create_app())
    assert client.get("/api/v1/auth/me").status_code == 401

    bad = client.post("/api/v1/auth/login", json={"username": "mahmud", "password": "nope", "code": "000000"})
    assert bad.status_code == 401 and bad.json()["detail"] == "invalid_credentials"

    ok = client.post(
        "/api/v1/auth/login", json={"username": "mahmud", "password": PASSWORD, "code": code_for(account)}
    )
    assert ok.status_code == 200
    cookie = ok.headers["set-cookie"]
    assert SESSION_COOKIE in cookie and "HttpOnly" in cookie and "samesite=lax" in cookie.lower()

    assert client.get("/api/v1/auth/me").json()["display_name"] == "Mahmud"
    devices = client.get("/api/v1/auth/devices").json()
    assert len(devices) == 1 and devices[0]["current"] is True

    assert client.post("/api/v1/auth/logout").status_code == 204
    assert client.get("/api/v1/auth/me").status_code == 401


@requires_db
def test_one_device_can_log_out_another(db, account):
    phone = auth_service.login(db, "mahmud", PASSWORD, code_for(account), device="Android phone")
    laptop = TestClient(create_app())
    laptop.post(
        "/api/v1/auth/login", json={"username": "mahmud", "password": PASSWORD, "code": code_for(account)}
    )
    assert len(laptop.get("/api/v1/auth/devices").json()) == 2
    assert laptop.delete(f"/api/v1/auth/devices/{phone.session.id}").status_code == 204
    assert auth_service.user_for_token(db, phone.token) is None
    assert laptop.delete("/api/v1/auth/devices/99999").status_code == 404


@requires_db
def test_bearer_token_works_for_future_native_app(db, account):
    r = auth_service.login(db, "mahmud", PASSWORD, code_for(account))
    client = TestClient(create_app())
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {r.token}"}).status_code == 200


@requires_db
def test_reset_authenticator_gives_new_secret_and_logs_out_everywhere(db, account):
    old_secret = account.user.totp_secret
    r = auth_service.login(db, "mahmud", PASSWORD, code_for(account))
    uri = auth_service.reset_authenticator(db)
    new_secret = account.user.totp_secret
    assert new_secret != old_secret and f"secret={new_secret}" in uri
    assert auth_service.user_for_token(db, r.token) is None
    assert auth_service.login(db, "mahmud", PASSWORD, pyotp.TOTP(new_secret).now()).token


@requires_db
def test_reset_password_unlocks_and_logs_out_everywhere(db, account):
    r = auth_service.login(db, "mahmud", PASSWORD, code_for(account))
    for _ in range(5):
        with pytest.raises(auth_service.AuthError):
            auth_service.login(db, "mahmud", "wrong password", "000000")
    with pytest.raises(ValueError):
        auth_service.reset_password(db, "short")
    auth_service.reset_password(db, "a brand new password")
    assert auth_service.user_for_token(db, r.token) is None
    assert auth_service.login(db, "mahmud", "a brand new password", code_for(account)).token


@requires_db
def test_resets_need_an_account(db):
    with pytest.raises(ValueError):
        auth_service.reset_authenticator(db)
