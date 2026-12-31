from datetime import UTC, datetime

from fastapi import APIRouter
from pydantic import BaseModel

from app.core.config import get_settings

router = APIRouter(tags=["system"])


class Health(BaseModel):
    status: str
    env: str
    sending_enabled: bool
    time_utc: datetime


@router.get("/health", response_model=Health)
def health() -> Health:
    s = get_settings()
    return Health(
        status="ok",
        env=s.env,
        sending_enabled=s.outbound_sending_enabled,
        time_utc=datetime.now(UTC),
    )
