from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select

from app.config import settings
from app.database import AsyncSessionLocal
from app.models.user import User
from app.services.auth import hash_password
from app.routers import (
    agenda,
    graph,
    import_router,
    inbox,
    next_actions,
    notes,
    projects,
    search,
    someday,
    summary,
    waiting_for,
)
from app.routers.auth import router as auth_router
from app.routers.admin import router as admin_router
from app.routers.issues import router as issues_router
from app.routers.heatmap import router as heatmap_router


async def _seed_users() -> None:
    """Ensure the three bootstrap users exist. Idempotent — safe to run on every startup."""
    seed_specs = [
        {"username": "admin", "is_admin": True},
        {"username": "chris_personal", "is_admin": False},
        {"username": "chris_work", "is_admin": False},
    ]
    async with AsyncSessionLocal() as db:
        for spec in seed_specs:
            result = await db.execute(select(User).where(User.username == spec["username"]))
            if result.scalar_one_or_none() is None:
                db.add(User(
                    username=spec["username"],
                    hashed_password=hash_password("admin"),
                    is_admin=spec["is_admin"],
                    is_active=True,
                    must_change_password=True,
                ))
        await db.commit()


@asynccontextmanager
async def lifespan(app: FastAPI):
    await _seed_users()
    yield


app = FastAPI(
    title="GTD + Zettelkasten",
    description="Personal productivity platform combining GTD with zettelkasten",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if settings.debug else ["http://localhost", "http://localhost:80"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

API_PREFIX = "/api/v1"

app.include_router(auth_router, prefix=API_PREFIX)
app.include_router(admin_router, prefix=API_PREFIX)
app.include_router(projects.router, prefix=API_PREFIX)
app.include_router(agenda.router, prefix=API_PREFIX)
app.include_router(next_actions.router, prefix=API_PREFIX)
app.include_router(waiting_for.router, prefix=API_PREFIX)
app.include_router(notes.router, prefix=API_PREFIX)
app.include_router(someday.router, prefix=API_PREFIX)
app.include_router(inbox.router, prefix=API_PREFIX)
app.include_router(graph.router, prefix=API_PREFIX)
app.include_router(summary.router, prefix=API_PREFIX)
app.include_router(search.router, prefix=API_PREFIX)
app.include_router(import_router.router, prefix=API_PREFIX)
app.include_router(issues_router, prefix=API_PREFIX)
app.include_router(heatmap_router, prefix=API_PREFIX)


@app.get("/api/v1/health", tags=["health"])
async def health():
    from sqlalchemy import text

    try:
        async with AsyncSessionLocal() as session:
            await session.execute(text("SELECT 1"))
        db_status = "connected"
    except Exception as e:
        db_status = f"error: {e}"

    return {"status": "ok", "db": db_status}
