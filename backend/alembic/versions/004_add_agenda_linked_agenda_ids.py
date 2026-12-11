"""add linked_agenda_ids to agenda

Revision ID: 004
Revises: 003
Create Date: 2026-03-31
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ARRAY

revision = "004"
down_revision = "003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "agenda",
        sa.Column("linked_agenda_ids", ARRAY(sa.Text()), nullable=False, server_default="{}"),
    )


def downgrade() -> None:
    op.drop_column("agenda", "linked_agenda_ids")
