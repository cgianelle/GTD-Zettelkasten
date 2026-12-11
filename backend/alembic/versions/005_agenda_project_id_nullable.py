"""make agenda.project_id nullable

Revision ID: 005
Revises: 004
Create Date: 2026-03-31
"""
from alembic import op
import sqlalchemy as sa

revision = "005"
down_revision = "004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column("agenda", "project_id", nullable=True)


def downgrade() -> None:
    # Set any NULLs to empty string before restoring NOT NULL
    op.execute("UPDATE agenda SET project_id = '' WHERE project_id IS NULL")
    op.alter_column("agenda", "project_id", nullable=False)
