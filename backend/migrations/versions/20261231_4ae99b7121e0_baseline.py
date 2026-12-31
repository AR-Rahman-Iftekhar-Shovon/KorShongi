"""baseline

Revision ID: 4ae99b7121e0
Revises:
Create Date: 2026-12-31 12:05:11.669386+00:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op


revision: str = "4ae99b7121e0"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
