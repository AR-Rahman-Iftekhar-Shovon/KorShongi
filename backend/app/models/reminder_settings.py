from sqlalchemy import ARRAY, Boolean, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class ReminderSettings(Base):
    """How reminders behave for the whole office. Always exactly one row, with id 1."""

    __tablename__ = "reminder_settings"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=False, default=1)
    stopped: Mapped[bool] = mapped_column(Boolean, default=False)  # "Stop all sending"
    sending_mode: Mapped[str] = mapped_column(String(20), default="approve_once")
    gap_days: Mapped[int] = mapped_column(Integer, default=2)
    max_tries: Mapped[int] = mapped_column(Integer, default=3)
    # Dhaka time: from the start hour up to, not including, the end hour
    start_hour: Mapped[int] = mapped_column(Integer, default=9)
    end_hour: Mapped[int] = mapped_column(Integer, default=20)
    days_off: Mapped[list[int]] = mapped_column(ARRAY(Integer), default=lambda: [4])  # Monday is 0, Friday 4
    red_days: Mapped[int] = mapped_column(Integer, default=3)
    orange_days: Mapped[int] = mapped_column(Integer, default=7)
    yellow_days: Mapped[int] = mapped_column(Integer, default=15)
