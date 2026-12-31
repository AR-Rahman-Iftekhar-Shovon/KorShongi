"""Login, sessions and the adviser account. API routes and the CLI call these; no rules live elsewhere."""

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import (
    hash_password,
    hash_token,
    new_session_token,
    new_totp_secret,
    totp_uri,
    verify_password,
    verify_totp,
)
from app.models.login_session import LoginSession
from app.models.user import User

MIN_PASSWORD_LENGTH = 10
# Refresh last_seen_at at most this often, so every request doesn't write to the database.
_SEEN_REFRESH = timedelta(minutes=5)


class AuthError(Exception):
    """Login failed. `code` is safe to show; it never says which part was wrong."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


@dataclass
class NewAccount:
    user: User
    totp_uri: str


@dataclass
class LoginResult:
    user: User
    token: str
    session: LoginSession


def _now() -> datetime:
    return datetime.now(UTC)


def create_adviser(db: Session, username: str, display_name: str, password: str) -> NewAccount:
    """Create the single adviser account. Returns the link for the authenticator app."""
    if db.scalar(select(User.id).limit(1)) is not None:
        raise ValueError("An adviser account already exists. Version 1 supports one user.")
    if len(password) < MIN_PASSWORD_LENGTH:
        raise ValueError(f"Password must be at least {MIN_PASSWORD_LENGTH} characters.")
    secret = new_totp_secret()
    user = User(
        username=username.strip().lower(),
        display_name=display_name.strip(),
        password_hash=hash_password(password),
        totp_secret=secret,
        failed_logins=0,
    )
    db.add(user)
    db.commit()
    return NewAccount(user=user, totp_uri=totp_uri(secret, user.username, get_settings().totp_issuer))


def login(
    db: Session,
    username: str,
    password: str,
    code: str,
    device: str = "",
    ip: str = "",
    now: datetime | None = None,
) -> LoginResult:
    """Password + 6-digit authenticator code. Locks the account after repeated failures."""
    s = get_settings()
    now = now or _now()
    user = db.scalar(select(User).where(User.username == username.strip().lower()))
    if user is None:
        raise AuthError("invalid_credentials")
    if user.locked_until and user.locked_until > now:
        raise AuthError("locked")

    if not (verify_password(password, user.password_hash) and verify_totp(user.totp_secret, code)):
        user.failed_logins += 1
        if user.failed_logins >= s.login_max_failures:
            user.locked_until = now + timedelta(minutes=s.login_lockout_minutes)
            user.failed_logins = 0
        db.commit()
        raise AuthError("invalid_credentials")

    user.failed_logins = 0
    user.locked_until = None
    token = new_session_token()
    session = LoginSession(
        user_id=user.id,
        token_hash=hash_token(token),
        device=device[:255],
        ip_address=ip[:64],
        created_at=now,
        last_seen_at=now,
        expires_at=now + timedelta(days=s.session_days),
    )
    db.add(session)
    db.commit()
    return LoginResult(user=user, token=token, session=session)


def user_for_token(db: Session, token: str, now: datetime | None = None) -> tuple[User, LoginSession] | None:
    """The user behind a session token, or None if it is unknown, expired or logged out."""
    now = now or _now()
    session = db.scalar(select(LoginSession).where(LoginSession.token_hash == hash_token(token)))
    if session is None or session.revoked_at is not None or session.expires_at <= now:
        return None
    if now - session.last_seen_at > _SEEN_REFRESH:
        session.last_seen_at = now
        db.commit()
    user = db.get(User, session.user_id)
    return (user, session) if user else None


def logout(db: Session, session: LoginSession) -> None:
    session.revoked_at = _now()
    db.commit()


def active_sessions(db: Session, user: User, now: datetime | None = None) -> list[LoginSession]:
    now = now or _now()
    return list(
        db.scalars(
            select(LoginSession)
            .where(
                LoginSession.user_id == user.id,
                LoginSession.revoked_at.is_(None),
                LoginSession.expires_at > now,
            )
            .order_by(LoginSession.last_seen_at.desc())
        )
    )


def revoke_session(db: Session, user: User, session_id: int) -> bool:
    """Log out one device. Returns False if it isn't this user's active session."""
    result = db.execute(
        update(LoginSession)
        .where(
            LoginSession.id == session_id, LoginSession.user_id == user.id, LoginSession.revoked_at.is_(None)
        )
        .values(revoked_at=_now())
    )
    db.commit()
    return result.rowcount > 0


def _the_adviser(db: Session) -> User:
    user = db.scalar(select(User).order_by(User.id).limit(1))
    if user is None:
        raise ValueError("No adviser account yet. Run create-user first.")
    return user


def _log_out_everywhere(db: Session, user: User) -> None:
    db.execute(
        update(LoginSession)
        .where(LoginSession.user_id == user.id, LoginSession.revoked_at.is_(None))
        .values(revoked_at=_now())
    )


def reset_authenticator(db: Session) -> str:
    """New authenticator secret (lost or replaced phone). Every device is logged out, since the old
    phone may be in someone else's hands. Only reachable from the server's command line."""
    user = _the_adviser(db)
    user.totp_secret = new_totp_secret()
    user.failed_logins = 0
    user.locked_until = None
    _log_out_everywhere(db, user)
    db.commit()
    return totp_uri(user.totp_secret, user.username, get_settings().totp_issuer)


def reset_password(db: Session, new_password: str) -> None:
    """Set a new password (forgotten or leaked). Every device is logged out. Command line only."""
    if len(new_password) < MIN_PASSWORD_LENGTH:
        raise ValueError(f"Password must be at least {MIN_PASSWORD_LENGTH} characters.")
    user = _the_adviser(db)
    user.password_hash = hash_password(new_password)
    user.failed_logins = 0
    user.locked_until = None
    _log_out_everywhere(db, user)
    db.commit()
