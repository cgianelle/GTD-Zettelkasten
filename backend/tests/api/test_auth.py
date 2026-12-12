from datetime import datetime, timedelta, timezone

import jwt
import pytest

from app.config import settings
from tests.conftest import DEFAULT_TEST_PASSWORD, bearer_headers

PROTECTED_LISTS = [
    "/projects", "/actions", "/waiting-for", "/notes", "/someday", "/inbox", "/agenda",
    "/issues", "/graph", "/summary", "/search?q=x", "/heatmap",
]


def _token(payload: dict, key: str | None = None, algorithm: str = "HS256") -> str:
    return jwt.encode(payload, key or settings.jwt_secret_key, algorithm=algorithm)


def _valid_payload(user_id: int, **overrides) -> dict:
    payload = {"sub": str(user_id), "exp": datetime.now(timezone.utc) + timedelta(hours=1)}
    return {**payload, **overrides}


@pytest.mark.parametrize("path", PROTECTED_LISTS)
async def test_protected_routes_require_a_token(anon_client, path):
    assert (await anon_client.get(path)).status_code == 401


async def test_expired_token_is_rejected(client_for, user_a):
    expired = _token(_valid_payload(user_a.id, exp=datetime.now(timezone.utc) - timedelta(minutes=1)))
    client = client_for(None)
    response = await client.get("/projects", headers={"Authorization": f"Bearer {expired}"})
    assert response.status_code == 401


async def test_token_signed_with_another_key_is_rejected(client_for, user_a):
    forged = _token(_valid_payload(user_a.id), key="x" * 40)
    response = await client_for(None).get("/projects", headers={"Authorization": f"Bearer {forged}"})
    assert response.status_code == 401


async def test_unsigned_alg_none_token_is_rejected(client_for, user_a):
    unsigned = jwt.encode(_valid_payload(user_a.id), key=None, algorithm="none")
    response = await client_for(None).get("/projects", headers={"Authorization": f"Bearer {unsigned}"})
    assert response.status_code == 401


async def test_token_without_expiry_is_rejected(client_for, user_a):
    no_expiry = _token({"sub": str(user_a.id)})
    response = await client_for(None).get("/projects", headers={"Authorization": f"Bearer {no_expiry}"})
    assert response.status_code == 401


async def test_deactivated_user_loses_access_immediately(client_for, make_user):
    user = await make_user("soon_inactive")
    client = client_for(user)
    assert (await client.get("/projects")).status_code == 200
    user.is_active = False
    assert (await client.get("/projects")).status_code == 401


async def test_must_change_password_blocks_entity_routes_but_not_change_password(client_for, make_user):
    user = await make_user("fresh", must_change_password=True)
    client = client_for(user)

    blocked = await client.get("/projects")
    assert blocked.status_code == 403
    assert blocked.json()["detail"] == "password_change_required"

    changed = await client.post(
        "/auth/change-password",
        json={"current_password": DEFAULT_TEST_PASSWORD, "new_password": "a-brand-new-secret"},
    )
    assert changed.status_code == 200
    assert changed.json()["must_change_password"] is False

    fresh_headers = {"Authorization": f"Bearer {changed.json()['access_token']}"}
    assert (await client.get("/projects", headers=fresh_headers)).status_code == 200


async def test_non_admin_cannot_use_admin_routes(client_a):
    assert (await client_a.get("/admin/users")).status_code == 403


class TestLogin:
    async def test_login_with_correct_password_returns_a_working_token(self, anon_client, make_user):
        user = await make_user("alice")
        response = await anon_client.post(
            "/auth/login", json={"username": "alice", "password": DEFAULT_TEST_PASSWORD}
        )
        assert response.status_code == 200
        token = response.json()["access_token"]
        me = await anon_client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert me.json()["id"] == user.id

    async def test_wrong_password_and_unknown_user_look_identical(self, anon_client, make_user):
        await make_user("alice")
        wrong = await anon_client.post("/auth/login", json={"username": "alice", "password": "nope-nope"})
        unknown = await anon_client.post("/auth/login", json={"username": "ghost", "password": "nope-nope"})
        assert wrong.status_code == unknown.status_code == 401
        assert wrong.json() == unknown.json()

    async def test_deactivated_account_cannot_log_in(self, anon_client, make_user):
        await make_user("dormant", is_active=False)
        response = await anon_client.post(
            "/auth/login", json={"username": "dormant", "password": DEFAULT_TEST_PASSWORD}
        )
        assert response.status_code == 403

    async def test_password_longer_than_72_bytes_is_a_clean_401_not_a_500(self, anon_client, make_user):
        await make_user("alice")
        response = await anon_client.post("/auth/login", json={"username": "alice", "password": "x" * 100})
        assert response.status_code == 401

    async def test_repeated_failures_lock_the_username_with_retry_after(self, anon_client, make_user):
        await make_user("alice")
        for _ in range(5):
            assert (await anon_client.post(
                "/auth/login", json={"username": "alice", "password": "wrong-password"}
            )).status_code == 401

        locked = await anon_client.post(
            "/auth/login", json={"username": "alice", "password": DEFAULT_TEST_PASSWORD}
        )
        assert locked.status_code == 429
        assert int(locked.headers["Retry-After"]) > 0


class TestChangePassword:
    async def test_rejects_wrong_current_password(self, client_a):
        response = await client_a.post(
            "/auth/change-password", json={"current_password": "wrong", "new_password": "long-enough-1"}
        )
        assert response.status_code == 400

    async def test_rejects_new_password_over_72_bytes(self, client_a):
        response = await client_a.post(
            "/auth/change-password",
            json={"current_password": DEFAULT_TEST_PASSWORD, "new_password": "y" * 73},
        )
        assert response.status_code == 422

    async def test_rejects_short_new_password(self, client_a):
        response = await client_a.post(
            "/auth/change-password", json={"current_password": DEFAULT_TEST_PASSWORD, "new_password": "short"}
        )
        assert response.status_code == 422


async def test_me_returns_the_authenticated_user(client_for, make_user):
    user = await make_user("carol")
    response = await client_for(user).get("/auth/me")
    assert response.json()["username"] == "carol"
    assert "hashed_password" not in response.json()
    assert bearer_headers(user)["Authorization"].startswith("Bearer ")
