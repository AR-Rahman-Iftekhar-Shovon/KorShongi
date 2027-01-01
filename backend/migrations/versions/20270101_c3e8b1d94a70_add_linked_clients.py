"""add linked clients

Revision ID: c3e8b1d94a70
Revises: a9d00e2e7f4f
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "c3e8b1d94a70"
down_revision: str | None = "a9d00e2e7f4f"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "client_groups",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_client_groups")),
    )
    op.add_column("clients", sa.Column("group_id", sa.Integer(), nullable=True))
    op.create_index(op.f("ix_clients_group_id"), "clients", ["group_id"], unique=False)
    op.create_foreign_key(
        op.f("fk_clients_group_id_client_groups"), "clients", "client_groups", ["group_id"], ["id"]
    )


def downgrade() -> None:
    op.drop_constraint(op.f("fk_clients_group_id_client_groups"), "clients", type_="foreignkey")
    op.drop_index(op.f("ix_clients_group_id"), table_name="clients")
    op.drop_column("clients", "group_id")
    op.drop_table("client_groups")
