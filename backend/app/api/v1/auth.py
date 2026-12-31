from datetime import datetime

from fastapi import APIRouter, HTTPException, Request, Response, status
from pydantic import BaseModel, Field

from app.api.deps import SESSION_COOKIE, DbSession, LoggedIn
from app.core.config import get_settings
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginIn(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=256)
    code: str = Field(min_length=6, max_length=8, description="6-digit code from the authenticator app")


class Me(BaseModel):
    id: int
    username: str
    display_name: str


class DeviceOut(BaseModel):
    id: int
    device: str
    ip_address: str
    created_at: datetime
    last_seen_at: datetime
    current: bool


@router.post("/login", response_model=Me)
def login(body: LoginIn, request: Request, response: Response, db: DbSession) -> Me:
    try:
        result = auth_service.login(
            db,
            body.username,
            body.password,
            body.code,
            device=request.headers.get("user-agent", ""),
            ip=request.client.host if request.client else "",
        )
    except auth_service.AuthError as e:
        code = status.HTTP_429_TOO_MANY_REQUESTS if e.code == "locked" else status.HTTP_401_UNAUTHORIZED
        raise HTTPException(code, detail=e.code) from None
    s = get_settings()
    response.set_cookie(
        SESSION_COOKIE,
        result.token,
        max_age=s.session_days * 24 * 3600,
        httponly=True,
        secure=s.cookie_secure,
        samesite="lax",
        path="/",
    )
    return Me(id=result.user.id, username=result.user.username, display_name=result.user.display_name)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(me: LoggedIn, response: Response, db: DbSession) -> None:
    auth_service.logout(db, me.session)
    response.delete_cookie(SESSION_COOKIE, path="/")


@router.get("/me", response_model=Me)
def who_am_i(me: LoggedIn) -> Me:
    return Me(id=me.user.id, username=me.user.username, display_name=me.user.display_name)


@router.get("/devices", response_model=list[DeviceOut])
def devices(me: LoggedIn, db: DbSession) -> list[DeviceOut]:
    return [
        DeviceOut(
            id=s.id,
            device=s.device,
            ip_address=s.ip_address,
            created_at=s.created_at,
            last_seen_at=s.last_seen_at,
            current=s.id == me.session.id,
        )
        for s in auth_service.active_sessions(db, me.user)
    ]


@router.delete("/devices/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def log_out_device(session_id: int, me: LoggedIn, db: DbSession) -> None:
    if not auth_service.revoke_session(db, me.user, session_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="device_not_found")
