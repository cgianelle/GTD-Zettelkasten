"""add status and completed_at to agenda

Revision ID: 009
Revises: 008
Create Date: 2026-04-01
"""
from alembic import op
import sqlalchemy as sa

revision = "009"
down_revision = "008"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "agenda",
        sa.Column("status", sa.VARCHAR(16), nullable=False, server_default="open"),
    )
    op.add_column(
        "agenda",
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade():
    op.drop_column("agenda", "completed_at")
    op.drop_column("agenda", "status")
