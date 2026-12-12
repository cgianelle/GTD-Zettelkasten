from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.config import settings

# Server-side guards so a stuck statement or lock cannot stall every request.
_SERVER_SETTINGS = {"statement_timeout": "30000", "lock_timeout": "15000"}

engine = create_async_engine(
    settings.database_url,
    echo=settings.debug,
    pool_pre_ping=True,
    pool_size=10,
    pool_timeout=10,
    connect_args={"server_settings": _SERVER_SETTINGS},
)

AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    pass
