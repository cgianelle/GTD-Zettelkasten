import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from app.config import settings
from app.dependencies import DbSession
from app.routers import (
    admin,
    agenda,
    auth,
    graph,
    heatmap,
    import_router,
    inbox,
    issues,
    next_actions,
    notes,
    projects,
    search,
    someday,
    summary,
    waiting_for,
)

logging.basicConfig(level=logging.DEBUG if settings.debug else logging.INFO)
logger = logging.getLogger("app")

API_PREFIX = "/api/v1"

app = FastAPI(
    title="GTD + Zettelkasten",
    description="Personal productivity platform combining GTD with zettelkasten",
    version="1.0.0",
    docs_url="/api/docs" if settings.docs_enabled else None,
    redoc_url="/api/redoc" if settings.docs_enabled else None,
    openapi_url="/api/openapi.json" if settings.docs_enabled else None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if settings.debug else settings.cors_origin_list,
    allow_credentials=not settings.debug,
    allow_methods=["*"],
    allow_headers=["*"],
)

for module in (
    auth,
    admin,
    projects,
    agenda,
    next_actions,
    waiting_for,
    notes,
    someday,
    inbox,
    graph,
    summary,
    search,
    import_router,
    issues,
    heatmap,
):
    app.include_router(module.router, prefix=API_PREFIX)


@app.exception_handler(IntegrityError)
async def integrity_error_handler(request: Request, exc: IntegrityError) -> JSONResponse:
    logger.warning("Integrity error on %s %s: %s", request.method, request.url.path, exc.orig)
    return JSONResponse(status_code=409, content={"detail": "The request conflicts with existing data"})


@app.get(f"{API_PREFIX}/health", tags=["health"])
async def health(db: DbSession):
    try:
        await db.execute(text("SELECT 1"))
    except (SQLAlchemyError, OSError, TimeoutError):
        logger.exception("Health check: database unreachable")
        return JSONResponse(status_code=503, content={"status": "unavailable", "db": "unavailable"})
    return {"status": "ok", "db": "connected"}
