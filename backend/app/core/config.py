from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuration from environment variables (prefix KORSHONGI_) or a local .env file."""

    model_config = SettingsConfigDict(env_prefix="KORSHONGI_", env_file=".env", extra="ignore")

    env: Literal["development", "test", "production"] = "development"
    timezone: str = "Asia/Dhaka"

    # Safety switch: the test system must never message real clients.
    # Only production may turn this on, and only deliberately.
    outbound_sending_enabled: bool = False

    def model_post_init(self, __context: object) -> None:
        if self.outbound_sending_enabled and self.env != "production":
            raise ValueError("Outbound sending can only be enabled in production.")


@lru_cache
def get_settings() -> Settings:
    return Settings()
