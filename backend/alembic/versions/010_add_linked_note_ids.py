"""add linked_note_ids to next_actions and waiting_for

Revision ID: 010
Revises: 009
Create Date: 2026-04-02
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "010"
down_revision = "009"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "next_actions",
        sa.Column(
            "linked_note_ids",
            postgresql.ARRAY(sa.Text()),
            nullable=False,
            server_default="{}",
        ),
    )
    op.add_column(
        "waiting_for",
        sa.Column(
            "linked_note_ids",
            postgresql.ARRAY(sa.Text()),
            nullable=False,
            server_default="{}",
        ),
    )


def downgrade():
    op.drop_column("waiting_for", "linked_note_ids")
    op.drop_column("next_actions", "linked_note_ids")
