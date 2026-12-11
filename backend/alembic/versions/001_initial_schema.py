"""initial schema

Revision ID: 001
Revises:
Create Date: 2026-03-30
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ARRAY

revision = "001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # id_sequences — drives all ID generation
    op.create_table(
        "id_sequences",
        sa.Column("prefix", sa.String(4), primary_key=True),
        sa.Column("last_val", sa.Integer(), nullable=False, server_default="0"),
    )
    op.execute(
        "INSERT INTO id_sequences (prefix, last_val) VALUES "
        "('p',0),('wg',0),('a',0),('w',0),('n',0),('s',0),('i',0)"
    )

    # projects
    op.create_table(
        "projects",
        sa.Column("id", sa.String(16), primary_key=True),
        sa.Column("item_type", sa.String(16), nullable=False),
        sa.Column("context", sa.String(16), nullable=False, server_default="personal"),
        sa.Column("objective", sa.Text(), nullable=False),
        sa.Column("links", ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("target_date", sa.Date(), nullable=True),
        sa.Column("status", sa.String(16), nullable=False, server_default="planning"),
        sa.Column("priority", sa.SmallInteger(), nullable=False, server_default="5"),
        sa.Column("raci_responsible", ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("raci_consulted", ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("idx_projects_status", "projects", ["status"])
    op.create_index("idx_projects_context", "projects", ["context"])
    op.create_index("idx_projects_archived_at", "projects", ["archived_at"])

    # next_actions
    op.create_table(
        "next_actions",
        sa.Column("id", sa.String(16), primary_key=True),
        sa.Column("project_ids", ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("context", sa.String(16), nullable=False, server_default="personal"),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("notes", ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("delegates", ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("deadline", sa.Date(), nullable=True),
        sa.Column("status", sa.String(16), nullable=False, server_default="open"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("idx_na_status", "next_actions", ["status"])
    op.create_index("idx_na_deadline", "next_actions", ["deadline"])
    op.create_index("idx_na_context", "next_actions", ["context"])

    # waiting_for
    op.create_table(
        "waiting_for",
        sa.Column("id", sa.String(16), primary_key=True),
        sa.Column("project_ids", ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("context", sa.String(16), nullable=False, server_default="personal"),
        sa.Column("who", ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("notes", ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("status", sa.String(16), nullable=False, server_default="open"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("idx_wf_status", "waiting_for", ["status"])
    op.create_index("idx_wf_context", "waiting_for", ["context"])

    # notes
    op.create_table(
        "notes",
        sa.Column("id", sa.String(16), primary_key=True),
        sa.Column("context", sa.String(16), nullable=False, server_default="personal"),
        sa.Column("reference_ids", ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("linked_note_ids", ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("details", sa.Text(), nullable=False),
        sa.Column("tags", ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("idx_notes_context", "notes", ["context"])
    op.execute("CREATE INDEX idx_notes_tags ON notes USING GIN(tags)")
    op.execute("CREATE INDEX idx_notes_refs ON notes USING GIN(reference_ids)")

    # someday
    op.create_table(
        "someday",
        sa.Column("id", sa.String(16), primary_key=True),
        sa.Column("context", sa.String(16), nullable=False, server_default="personal"),
        sa.Column("objective", sa.Text(), nullable=False),
        sa.Column("links", ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("status", sa.String(16), nullable=False, server_default="active"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("idx_someday_status", "someday", ["status"])
    op.create_index("idx_someday_context", "someday", ["context"])

    # inbox
    op.create_table(
        "inbox",
        sa.Column("id", sa.String(16), primary_key=True),
        sa.Column("context", sa.String(16), nullable=False, server_default="personal"),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("notes", ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("status", sa.String(16), nullable=False, server_default="open"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("processed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("idx_inbox_status", "inbox", ["status"])
    op.create_index("idx_inbox_context", "inbox", ["context"])


def downgrade() -> None:
    op.drop_table("inbox")
    op.drop_table("someday")
    op.drop_table("notes")
    op.drop_table("waiting_for")
    op.drop_table("next_actions")
    op.drop_table("projects")
    op.drop_table("id_sequences")
