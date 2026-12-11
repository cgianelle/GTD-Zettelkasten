"""add agenda table

Revision ID: 003
Revises: 002
Create Date: 2026-03-31
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ARRAY

revision = "003"
down_revision = "002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "agenda",
        sa.Column("id", sa.String(16), primary_key=True),
        sa.Column("project_id", sa.Text(), nullable=False),
        sa.Column("who", ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("topic", sa.Text(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("linked_note_ids", ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("date", sa.Date(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("idx_agenda_project_id", "agenda", ["project_id"])
    op.create_index("idx_agenda_date", "agenda", ["date"])

    op.execute("INSERT INTO id_sequences (prefix, last_val) VALUES ('ag', 0)")


def downgrade() -> None:
    op.drop_table("agenda")
    op.execute("DELETE FROM id_sequences WHERE prefix = 'ag'")
