"""add tags to next_actions and waiting_for

Revision ID: 011
Revises: 010
Create Date: 2026-04-02
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "011"
down_revision = "010"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "next_actions",
        sa.Column(
            "tags",
            postgresql.ARRAY(sa.Text()),
            nullable=False,
            server_default="{}",
        ),
    )
    op.create_index(
        "ix_next_actions_tags",
        "next_actions",
        ["tags"],
        postgresql_using="gin",
    )
    op.add_column(
        "waiting_for",
        sa.Column(
            "tags",
            postgresql.ARRAY(sa.Text()),
            nullable=False,
            server_default="{}",
        ),
    )
    op.create_index(
        "ix_waiting_for_tags",
        "waiting_for",
        ["tags"],
        postgresql_using="gin",
    )


def downgrade():
    op.drop_index("ix_waiting_for_tags", table_name="waiting_for")
    op.drop_column("waiting_for", "tags")
    op.drop_index("ix_next_actions_tags", table_name="next_actions")
    op.drop_column("next_actions", "tags")
