from sqlalchemy import select

from app.bootstrap import secure_default_credentials
from app.models.user import User
from app.services.auth import verify_password


async def test_unused_default_password_accounts_get_the_configured_password(db_session, make_user):
    seeded = await make_user("seeded", password="admin", must_change_password=True)

    still_default = await secure_default_credentials(db_session, "a-much-better-secret")

    assert still_default == []
    user = (await db_session.execute(select(User).where(User.id == seeded.id))).scalar_one()
    assert verify_password("a-much-better-secret", user.hashed_password)
    assert not verify_password("admin", user.hashed_password)
    assert user.must_change_password is True


async def test_without_a_configured_password_default_accounts_are_only_reported(db_session, make_user):
    await make_user("seeded", password="admin", must_change_password=True)
    assert "seeded" in await secure_default_credentials(db_session, None)


async def test_accounts_that_already_logged_in_or_changed_password_are_left_alone(db_session, make_user):
    from datetime import UTC, datetime

    used = await make_user("used", password="admin")
    used.last_login_at = datetime.now(UTC)
    changed = await make_user("changed", password="not-the-default-pw")
    changed_hash = changed.hashed_password

    await secure_default_credentials(db_session, "a-much-better-secret")

    assert verify_password("admin", used.hashed_password)
    assert changed.hashed_password == changed_hash


async def test_a_deleted_admin_is_not_recreated(db_session):
    await secure_default_credentials(db_session, "a-much-better-secret")
    assert (await db_session.execute(select(User).where(User.username == "no_such_admin"))).first() is None
