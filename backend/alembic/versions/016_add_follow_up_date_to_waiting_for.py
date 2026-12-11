"""add follow_up_date to waiting_for

Revision ID: 016
Revises: 015
Create Date: 2026-04-15
"""
from alembic import op
import sqlalchemy as sa

revision = "016"
down_revision = "015"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("waiting_for", sa.Column("follow_up_date", sa.Date(), nullable=True))


def downgrade() -> None:
    op.drop_column("waiting_for", "follow_up_date")
