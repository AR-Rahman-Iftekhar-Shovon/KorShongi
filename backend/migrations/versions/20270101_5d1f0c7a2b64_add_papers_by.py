"""reminders by SMS, and how papers arrive

Revision ID: 5d1f0c7a2b64
Revises: 9c5998570a9a
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "5d1f0c7a2b64"
down_revision: str | None = "9c5998570a9a"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "clients", sa.Column("papers_by", sa.String(length=10), nullable=False, server_default="online")
    )
    op.alter_column("clients", "papers_by", server_default=None)
    # "phone" and "visit" meant a client who is not online: papers come to the office, reminders go by SMS.
    op.execute(
        "UPDATE clients SET papers_by = 'office', preferred_channel = 'sms' "
        "WHERE preferred_channel IN ('phone', 'visit')"
    )


def downgrade() -> None:
    op.execute("UPDATE clients SET preferred_channel = 'phone' WHERE preferred_channel = 'sms'")
    op.drop_column("clients", "papers_by")
