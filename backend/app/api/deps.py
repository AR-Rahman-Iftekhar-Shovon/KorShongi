from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.login_session import LoginSession
from app.models.user import User
from app.services import auth_service

SESSION_COOKIE = "korshongi_session"

DbSession = Annotated[Session, Depends(get_db)]


@dataclass
class CurrentLogin:
    user: User
    session: LoginSession


def _token_from(request: Request) -> str | None:
    # Browser (PWA) sends the httpOnly cookie; a future native app sends "Authorization: Bearer <token>".
    auth = request.headers.get("authorization", "")
    if auth.lower().startswith("bearer "):
        return auth[7:].strip() or None
    return request.cookies.get(SESSION_COOKIE)


def current_login(request: Request, db: DbSession) -> CurrentLogin:
    token = _token_from(request)
    found = auth_service.user_for_token(db, token) if token else None
    if found is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="not_logged_in")
    return CurrentLogin(user=found[0], session=found[1])


LoggedIn = Annotated[CurrentLogin, Depends(current_login)]
