import base64
from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

DEV_DATABASE_URL = "postgresql+pg8000://korshongi:korshongi_dev_only@127.0.0.1:5432/korshongi"
# Public on purpose: protects nothing but synthetic development data.
DEV_FIELD_KEY = base64.b64encode(b"korshongi-development-only-key!!").decode()


class Settings(BaseSettings):
    """Configuration from environment variables (prefix KORSHONGI_) or a local .env file."""

    model_config = SettingsConfigDict(env_prefix="KORSHONGI_", env_file=".env", extra="ignore")

    env: Literal["development", "test", "production"] = "development"
    timezone: str = "Asia/Dhaka"

    # Safety switch: the test system must never message real clients.
    # Only production may turn this on, and only deliberately.
    outbound_sending_enabled: bool = False

    # Matches docker-compose.dev.yml. Production must set KORSHONGI_DATABASE_URL.
    database_url: str = DEV_DATABASE_URL

    # Encrypts TIN and BIN in the database: base64 of 32 random bytes. Losing it makes them unreadable, so
    # back it up separately from the database.
    field_key: str = DEV_FIELD_KEY

    # Login and sessions
    session_days: int = 30
    login_max_failures: int = 5
    login_lockout_minutes: int = 15
    totp_issuer: str = "Korshongi"

    @property
    def cookie_secure(self) -> bool:
        """Cookies travel only over HTTPS outside local development."""
        return self.env == "production"

    def model_post_init(self, __context: object) -> None:
        if self.outbound_sending_enabled and self.env != "production":
            raise ValueError("Outbound sending can only be enabled in production.")
        if self.env == "production" and self.database_url == DEV_DATABASE_URL:
            raise ValueError("Production needs its own KORSHONGI_DATABASE_URL, not the development default.")
        if self.env == "production" and self.field_key == DEV_FIELD_KEY:
            raise ValueError("Production needs its own KORSHONGI_FIELD_KEY, not the development default.")
        try:
            key_bytes = len(base64.b64decode(self.field_key, validate=True))
        except ValueError:
            key_bytes = 0
        if key_bytes != 32:
            raise ValueError("KORSHONGI_FIELD_KEY must be base64 of exactly 32 bytes.")


@lru_cache
def get_settings() -> Settings:
    return Settings()
