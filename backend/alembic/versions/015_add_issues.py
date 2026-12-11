"""add issues table

Revision ID: 015
Revises: 014
Create Date: 2026-04-14
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ARRAY

revision = "015"
down_revision = "014"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "issues",
        sa.Column("id", sa.String(16), primary_key=True),
        sa.Column("project_id", sa.Text(), nullable=False),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("status", sa.String(16), nullable=False, server_default="backlog"),
        sa.Column("priority", sa.SmallInteger(), nullable=False, server_default="5"),
        sa.Column("linked_note_ids", ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("owner_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("idx_issues_project_id", "issues", ["project_id"])
    op.create_index("idx_issues_status", "issues", ["status"])
    op.create_index("idx_issues_owner_id", "issues", ["owner_id"])

    # Add iss prefix to id_sequences
    op.execute("INSERT INTO id_sequences (prefix, last_val) VALUES ('iss', 0) ON CONFLICT DO NOTHING")


def downgrade() -> None:
    op.drop_table("issues")
    op.execute("DELETE FROM id_sequences WHERE prefix = 'iss'")
