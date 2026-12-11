"""strip hash prefix from all entity IDs

Revision ID: 014
Revises: 013
Create Date: 2026-04-08
"""
from alembic import op

revision = "014"
down_revision = "013"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Primary keys
    op.execute("UPDATE projects    SET id = REPLACE(id, '#', '') WHERE id LIKE '#%'")
    op.execute("UPDATE next_actions SET id = REPLACE(id, '#', '') WHERE id LIKE '#%'")
    op.execute("UPDATE waiting_for  SET id = REPLACE(id, '#', '') WHERE id LIKE '#%'")
    op.execute("UPDATE notes        SET id = REPLACE(id, '#', '') WHERE id LIKE '#%'")
    op.execute("UPDATE someday      SET id = REPLACE(id, '#', '') WHERE id LIKE '#%'")
    op.execute("UPDATE inbox        SET id = REPLACE(id, '#', '') WHERE id LIKE '#%'")
    op.execute("UPDATE agenda       SET id = REPLACE(id, '#', '') WHERE id LIKE '#%'")

    # Scalar reference column
    op.execute(
        "UPDATE agenda SET project_id = REPLACE(project_id, '#', '') "
        "WHERE project_id LIKE '#%'"
    )

    # Array reference columns
    _strip_array("next_actions", "project_ids")
    _strip_array("next_actions", "linked_note_ids")
    _strip_array("waiting_for",  "project_ids")
    _strip_array("waiting_for",  "linked_note_ids")
    _strip_array("notes",        "reference_ids")
    _strip_array("notes",        "linked_note_ids")
    _strip_array("someday",      "project_ids")
    _strip_array("agenda",       "linked_note_ids")
    _strip_array("agenda",       "linked_agenda_ids")
    _strip_array("projects",     "related_ids")
    _strip_array("users",        "favorites")


def downgrade() -> None:
    # Primary keys
    op.execute("UPDATE projects     SET id = '#' || id WHERE id NOT LIKE '#%'")
    op.execute("UPDATE next_actions SET id = '#' || id WHERE id NOT LIKE '#%'")
    op.execute("UPDATE waiting_for  SET id = '#' || id WHERE id NOT LIKE '#%'")
    op.execute("UPDATE notes        SET id = '#' || id WHERE id NOT LIKE '#%'")
    op.execute("UPDATE someday      SET id = '#' || id WHERE id NOT LIKE '#%'")
    op.execute("UPDATE inbox        SET id = '#' || id WHERE id NOT LIKE '#%'")
    op.execute("UPDATE agenda       SET id = '#' || id WHERE id NOT LIKE '#%'")

    # Scalar reference column
    op.execute(
        "UPDATE agenda SET project_id = '#' || project_id "
        "WHERE project_id IS NOT NULL AND project_id NOT LIKE '#%' AND project_id != ''"
    )

    # Array reference columns
    _restore_array("next_actions", "project_ids")
    _restore_array("next_actions", "linked_note_ids")
    _restore_array("waiting_for",  "project_ids")
    _restore_array("waiting_for",  "linked_note_ids")
    _restore_array("notes",        "reference_ids")
    _restore_array("notes",        "linked_note_ids")
    _restore_array("someday",      "project_ids")
    _restore_array("agenda",       "linked_note_ids")
    _restore_array("agenda",       "linked_agenda_ids")
    _restore_array("projects",     "related_ids")
    _restore_array("users",        "favorites")


def _strip_array(table: str, column: str) -> None:
    op.execute(
        f"UPDATE {table} "
        f"SET {column} = ARRAY(SELECT REPLACE(x, '#', '') FROM UNNEST({column}) x) "
        f"WHERE EXISTS (SELECT 1 FROM UNNEST({column}) x WHERE x LIKE '#%')"
    )


def _restore_array(table: str, column: str) -> None:
    op.execute(
        f"UPDATE {table} "
        f"SET {column} = ARRAY(SELECT '#' || x FROM UNNEST({column}) x) "
        f"WHERE EXISTS (SELECT 1 FROM UNNEST({column}) x WHERE x != '' AND x NOT LIKE '#%')"
    )
