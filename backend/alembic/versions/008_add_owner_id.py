"""add owner_id to all entity tables and seed bootstrap users

Revision ID: 008
Revises: 007
Create Date: 2026-04-01
"""
from alembic import op
import sqlalchemy as sa

revision = "008"
down_revision = "007"
branch_labels = None
depends_on = None

CONTEXT_TABLES = [
    "projects",
    "next_actions",
    "waiting_for",
    "notes",
    "someday",
    "inbox",
]
AGENDA_TABLE = "agenda"
ALL_TABLES = CONTEXT_TABLES + [AGENDA_TABLE]


def _get_admin_hash() -> str:
    """Compute bcrypt hash of 'admin' at migration time."""
    import bcrypt
    return bcrypt.hashpw(b"admin", bcrypt.gensalt()).decode()


def upgrade() -> None:
    conn = op.get_bind()
    admin_hash = _get_admin_hash()

    # 1. Seed the three bootstrap users (idempotent via ON CONFLICT)
    conn.execute(sa.text("""
        INSERT INTO users (username, hashed_password, is_admin, is_active, must_change_password)
        VALUES
            ('admin',          :hash, true,  true, true),
            ('chris_personal', :hash, false, true, true),
            ('chris_work',     :hash, false, true, true)
        ON CONFLICT (username) DO NOTHING
    """), {"hash": admin_hash})

    # 2. Fetch their IDs
    personal_id = conn.execute(
        sa.text("SELECT id FROM users WHERE username = 'chris_personal'")
    ).scalar_one()
    work_id = conn.execute(
        sa.text("SELECT id FROM users WHERE username = 'chris_work'")
    ).scalar_one()
    admin_id = conn.execute(
        sa.text("SELECT id FROM users WHERE username = 'admin'")
    ).scalar_one()

    # 3. Add nullable owner_id to all entity tables
    for table in ALL_TABLES:
        op.add_column(table, sa.Column("owner_id", sa.Integer(), nullable=True))

    # 4. Backfill context tables based on context value
    for table in CONTEXT_TABLES:
        conn.execute(
            sa.text(f"UPDATE {table} SET owner_id = :pid WHERE context = 'personal'"),
            {"pid": personal_id},
        )
        conn.execute(
            sa.text(f"UPDATE {table} SET owner_id = :wid WHERE context = 'work'"),
            {"wid": work_id},
        )
        # Any row still NULL (unexpected context value) → admin
        conn.execute(
            sa.text(f"UPDATE {table} SET owner_id = :aid WHERE owner_id IS NULL"),
            {"aid": admin_id},
        )

    # 5. Agenda has no context column — all rows go to admin
    conn.execute(
        sa.text("UPDATE agenda SET owner_id = :aid"),
        {"aid": admin_id},
    )

    # 6. Enforce NOT NULL
    for table in ALL_TABLES:
        op.alter_column(table, "owner_id", nullable=False)

    # 7. FK constraints and indexes
    for table in ALL_TABLES:
        op.create_foreign_key(
            f"fk_{table}_owner_id",
            table,
            "users",
            ["owner_id"],
            ["id"],
            ondelete="RESTRICT",
        )
        op.create_index(f"idx_{table}_owner_id", table, ["owner_id"])


def downgrade() -> None:
    for table in ALL_TABLES:
        op.drop_constraint(f"fk_{table}_owner_id", table, type_="foreignkey")
        op.drop_index(f"idx_{table}_owner_id", table)
        op.drop_column(table, "owner_id")
