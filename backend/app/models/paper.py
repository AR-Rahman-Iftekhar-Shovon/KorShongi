from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Paper(Base):
    """A paper clients are asked for, such as a bank statement. Shared by all kinds of work, so the app can
    see that one bank statement answers both an income tax and an accounts request."""

    __tablename__ = "papers"

    id: Mapped[int] = mapped_column(primary_key=True)
    key: Mapped[str | None] = mapped_column(String(50), unique=True)  # set for starter papers only
    name_bn: Mapped[str] = mapped_column(String(200), default="")
    name_en: Mapped[str] = mapped_column(String(200), default="")
