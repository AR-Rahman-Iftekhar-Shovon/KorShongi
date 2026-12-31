from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel

from app.core.config import get_settings
from app.db.session import database_is_reachable

router = APIRouter(tags=["system"])


class Health(BaseModel):
    status: Literal["ok", "degraded"]
    env: str
    database: Literal["ok", "unavailable"]
    sending_enabled: bool
    time_utc: datetime


@router.get("/health", response_model=Health)
def health() -> Health:
    """Always answers, so the app can show what is down instead of failing silently."""
    s = get_settings()
    db_ok = database_is_reachable()
    return Health(
        status="ok" if db_ok else "degraded",
        env=s.env,
        database="ok" if db_ok else "unavailable",
        sending_enabled=s.outbound_sending_enabled,
        time_utc=datetime.now(UTC),
    )
