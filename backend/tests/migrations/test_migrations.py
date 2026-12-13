"""Migration chain tests. Data-rewriting revisions (014, 017) run on a scratch database."""
import asyncio
import os
import subprocess
import sys

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import NullPool

from tests.conftest import BACKEND_DIR, TEST_DATABASE_URL, run_alembic

SCRATCH_DB = "gtdzk_migration_scratch_test"
SCRATCH_URL = TEST_DATABASE_URL.rsplit("/", 1)[0] + f"/{SCRATCH_DB}"


def test_models_match_migrated_schema(migrated_database):
    """`alembic check`: autogenerate must not propose any change (ARCH-18)."""
    result = run_alembic("check")
    assert result.returncode == 0, result.stdout + result.stderr


def _alembic_on_scratch(*args: str) -> None:
    env = {**os.environ, "DATABASE_URL": SCRATCH_URL}
    result = subprocess.run([sys.executable, "-m", "alembic", *args], cwd=BACKEND_DIR, env=env,
                            capture_output=True, text=True)
    assert result.returncode == 0, result.stdout + result.stderr


async def _recreate_scratch_database() -> None:
    admin = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool, isolation_level="AUTOCOMMIT")
    async with admin.connect() as conn:
        await conn.execute(text(f"DROP DATABASE IF EXISTS {SCRATCH_DB} WITH (FORCE)"))
        await conn.execute(text(f"CREATE DATABASE {SCRATCH_DB}"))
    await admin.dispose()


async def _scratch(statement: str, **params):
    engine = create_async_engine(SCRATCH_URL, poolclass=NullPool)
    async with engine.begin() as conn:
        result = await conn.execute(text(statement), params)
        rows = result.fetchall() if result.returns_rows else []
    await engine.dispose()
    return rows


@pytest.fixture
def scratch_database(migrated_database):
    asyncio.run(_recreate_scratch_database())
    yield
    asyncio.run(_drop_scratch_database())


async def _drop_scratch_database():
    admin = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool, isolation_level="AUTOCOMMIT")
    async with admin.connect() as conn:
        await conn.execute(text(f"DROP DATABASE IF EXISTS {SCRATCH_DB} WITH (FORCE)"))
    await admin.dispose()


def test_revision_014_strips_hash_from_ids_and_references(scratch_database):
    _alembic_on_scratch("upgrade", "013")
    asyncio.run(_scratch(
        "INSERT INTO projects (id, item_type, context, objective, owner_id, related_ids) "
        "SELECT '#p1', 'project', 'work', 'Goal', id, ARRAY['#wg2'] FROM users WHERE username='admin'"
    ))
    asyncio.run(_scratch(
        "INSERT INTO next_actions (id, project_ids, context, description, owner_id, linked_note_ids) "
        "SELECT '#a7', ARRAY['#p1','#p2'], 'work', 'Task', id, ARRAY['#n3'] FROM users WHERE username='admin'"
    ))

    _alembic_on_scratch("upgrade", "014")

    (project,) = asyncio.run(_scratch("SELECT id, related_ids FROM projects"))
    assert project == ("p1", ["wg2"])
    (action,) = asyncio.run(_scratch("SELECT id, project_ids, linked_note_ids FROM next_actions"))
    assert action == ("a7", ["p1", "p2"], ["n3"])


def test_revision_017_drops_the_context_column(scratch_database):
    _alembic_on_scratch("upgrade", "016")
    columns = asyncio.run(_scratch(
        "SELECT column_name FROM information_schema.columns WHERE table_name='projects'"))
    assert ("context",) in columns

    _alembic_on_scratch("upgrade", "017")

    columns = asyncio.run(_scratch(
        "SELECT column_name FROM information_schema.columns WHERE table_name='projects'"))
    assert ("context",) not in columns


def test_head_seeds_every_id_sequence_prefix(migrated_database):
    async def prefixes():
        engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
        async with engine.connect() as conn:
            rows = (await conn.execute(text("SELECT prefix FROM id_sequences"))).fetchall()
        await engine.dispose()
        return {r[0] for r in rows}

    assert asyncio.run(prefixes()) >= {"p", "wg", "a", "w", "n", "s", "i", "ag", "iss"}
