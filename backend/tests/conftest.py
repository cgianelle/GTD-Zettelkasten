"""Test harness: real PostgreSQL (never SQLite), migrations applied once per session,
every test isolated in a transaction that is rolled back (SAVEPOINT mode, so handlers may commit).

Environment is configured BEFORE the app is imported, because settings and the engine are
created at import time.
"""
import asyncio
import os
import subprocess
import sys
from pathlib import Path

TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL", "postgresql+asyncpg://gtduser:gtdpass@localhost:5432/gtdzk_test"
)
TEST_JWT_SECRET = "test-secret-key-that-is-definitely-long-enough-0123456789"

if not TEST_DATABASE_URL.rsplit("/", 1)[-1].endswith("_test"):
    raise RuntimeError(
        "Refusing to run: the test database name must end with '_test' "
        f"(got {TEST_DATABASE_URL.rsplit('/', 1)[-1]!r}). The tests DROP the public schema."
    )

os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ["ENVIRONMENT"] = "test"
os.environ["JWT_SECRET_KEY"] = TEST_JWT_SECRET
os.environ["BCRYPT_ROUNDS"] = "4"  # fast hashing; production uses 12

import httpx  # noqa: E402
import pytest  # noqa: E402
import pytest_asyncio  # noqa: E402
from sqlalchemy import text  # noqa: E402
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine  # noqa: E402
from sqlalchemy.pool import NullPool  # noqa: E402

from app.dependencies import get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models.user import User  # noqa: E402
from app.services import login_throttle  # noqa: E402
from app.services.auth import create_access_token, hash_password  # noqa: E402

BACKEND_DIR = Path(__file__).resolve().parent.parent
DEFAULT_TEST_PASSWORD = "correct-horse-battery"


async def _reset_schema() -> None:
    engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
    async with engine.begin() as conn:
        await conn.execute(text("DROP SCHEMA public CASCADE"))
        await conn.execute(text("CREATE SCHEMA public"))
    await engine.dispose()


def run_alembic(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(
        [sys.executable, "-m", "alembic", *args],
        cwd=BACKEND_DIR,
        env=os.environ.copy(),
        capture_output=True,
        text=True,
    )


@pytest.fixture(scope="session")
def migrated_database() -> None:
    """Fresh schema + `alembic upgrade head`, once per session (also validates the whole chain)."""
    asyncio.run(_reset_schema())
    result = run_alembic("upgrade", "head")
    assert result.returncode == 0, result.stdout + result.stderr


@pytest.fixture(autouse=True)
def _reset_login_throttle():
    login_throttle.reset()
    yield
    login_throttle.reset()


@pytest_asyncio.fixture
async def engine(migrated_database):
    engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
    yield engine
    await engine.dispose()


@pytest_asyncio.fixture
async def db_session(engine):
    """A session inside an outer transaction; commits inside handlers only release a SAVEPOINT."""
    async with engine.connect() as connection:
        outer = await connection.begin()
        session = AsyncSession(
            bind=connection,
            expire_on_commit=False,
            join_transaction_mode="create_savepoint",
        )
        yield session
        await session.close()
        await outer.rollback()


@pytest_asyncio.fixture
async def api(db_session):
    """The FastAPI app with get_db bound to the rolled-back test session."""

    async def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    yield app
    app.dependency_overrides.clear()


@pytest.fixture
def make_user(db_session):
    counter = 0

    async def _make_user(
        username: str | None = None,
        *,
        is_admin: bool = False,
        is_active: bool = True,
        must_change_password: bool = False,
        password: str = DEFAULT_TEST_PASSWORD,
    ) -> User:
        nonlocal counter
        counter += 1
        user = User(
            username=username or f"user{counter}",
            hashed_password=hash_password(password),
            is_admin=is_admin,
            is_active=is_active,
            must_change_password=must_change_password,
        )
        db_session.add(user)
        await db_session.flush()
        return user

    return _make_user


def bearer_headers(user: User) -> dict[str, str]:
    token = create_access_token(user.id, user.username, user.is_admin, user.must_change_password)
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def client_for(api):
    """Factory: an httpx client authenticated as the given user."""
    clients: list[httpx.AsyncClient] = []

    def _client_for(user: User | None = None) -> httpx.AsyncClient:
        client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=api),
            base_url="http://test/api/v1",
            headers=bearer_headers(user) if user else {},
        )
        clients.append(client)
        return client

    yield _client_for
    for client in clients:
        await client.aclose()


@pytest_asyncio.fixture
async def user_a(make_user):
    return await make_user("tenant_a")


@pytest_asyncio.fixture
async def user_b(make_user):
    return await make_user("tenant_b")


@pytest_asyncio.fixture
async def client_a(client_for, user_a):
    return client_for(user_a)


@pytest_asyncio.fixture
async def client_b(client_for, user_b):
    return client_for(user_b)


@pytest_asyncio.fixture
async def anon_client(client_for):
    return client_for(None)


@pytest_asyncio.fixture
async def committed_api(engine):
    """Real commits through independent sessions, for concurrency tests. Cleans up after itself."""
    sessions = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async def override_get_db():
        async with sessions() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    yield app, sessions
    app.dependency_overrides.clear()
    async with engine.begin() as conn:
        await conn.execute(text(
            "TRUNCATE next_actions, waiting_for, notes, someday, inbox, agenda, issues, projects"
        ))
        await conn.execute(text("DELETE FROM users WHERE username LIKE 'committed\\_%'"))
        await conn.execute(text("UPDATE id_sequences SET last_val = 0"))
