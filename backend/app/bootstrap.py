"""One-shot bootstrap run by the container entrypoint after migrations (never by app workers).

Migration 008 seeds the accounts ``admin``, ``chris_personal`` and ``chris_work`` with the
well-known password ``admin`` and ``must_change_password=true``. This step closes that window:

* If ``ADMIN_INITIAL_PASSWORD`` is set, every such account that has never logged in and still
  uses the default password gets that password instead (it still must be changed on first login).
* Otherwise it logs a warning naming the accounts still on the default password.

It never creates accounts, so a deleted or renamed ``admin`` is not resurrected.
"""
import asyncio
import logging
import os

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import AsyncSessionLocal
from app.models.user import User
from app.services.auth import hash_password, verify_password

logger = logging.getLogger("app.bootstrap")

DEFAULT_PASSWORD = "admin"


async def secure_default_credentials(db: AsyncSession, initial_password: str | None) -> list[str]:
    """Returns the usernames still on the default password after this run."""
    users = (await db.execute(select(User).where(User.last_login_at.is_(None)))).scalars().all()
    still_default: list[str] = []
    for user in users:
        if not verify_password(DEFAULT_PASSWORD, user.hashed_password):
            continue
        if initial_password:
            user.hashed_password = hash_password(initial_password)
            user.must_change_password = True
        else:
            still_default.append(user.username)
    await db.commit()
    return still_default


async def main() -> None:
    logging.basicConfig(level=logging.INFO)
    initial_password = os.environ.get("ADMIN_INITIAL_PASSWORD") or None
    async with AsyncSessionLocal() as db:
        still_default = await secure_default_credentials(db, initial_password)
    if still_default:
        logger.warning(
            "Accounts still use the default password 'admin': %s. Set ADMIN_INITIAL_PASSWORD "
            "or change them on first login.",
            ", ".join(still_default),
        )


if __name__ == "__main__":
    asyncio.run(main())
