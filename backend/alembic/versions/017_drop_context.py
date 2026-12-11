"""drop context column from all entity tables

Revision ID: 017
Revises: 016
Create Date: 2026-04-27
"""
from alembic import op

revision = "017"
down_revision = "016"
branch_labels = None
depends_on = None

TABLES = [
    ("projects", "idx_projects_context"),
    ("next_actions", "idx_na_context"),
    ("waiting_for", "idx_wf_context"),
    ("notes", "idx_notes_context"),
    ("someday", "idx_someday_context"),
    ("inbox", "idx_inbox_context"),
]


def upgrade() -> None:
    for table, index_name in TABLES:
        op.drop_index(index_name, table_name=table)
        op.drop_column(table, "context")


def downgrade() -> None:
    import sqlalchemy as sa
    for table, index_name in TABLES:
        op.add_column(table, sa.Column("context", sa.String(16), nullable=False, server_default="personal"))
        op.create_index(index_name, table, ["context"])
