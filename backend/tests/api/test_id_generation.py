import asyncio
import re

import httpx
import pytest

from app.models.user import User
from app.services.auth import hash_password
from tests.conftest import bearer_headers

ID_FORMAT = {
    "/projects": (r"^p\d{3,}$", {"objective": "x"}),
    "/actions": (r"^a\d{3,}$", {"description": "x"}),
    "/waiting-for": (r"^w\d{3,}$", {"description": "x"}),
    "/notes": (r"^n\d{3,}$", {"details": "x"}),
    "/someday": (r"^s\d{3,}$", {"objective": "x"}),
    "/inbox": (r"^i\d{3,}$", {"content": "x"}),
    "/agenda": (r"^ag\d{3,}$", {"who": ["x"], "topic": "x"}),
    "/issues": (r"^iss\d{3,}$", {"project_id": "p1", "title": "x"}),
}


@pytest.mark.parametrize("path", ID_FORMAT)
async def test_ids_have_prefix_and_zero_padded_number(client_a, path):
    pattern, payload = ID_FORMAT[path]
    created = (await client_a.post(path, json=payload)).json()
    assert re.match(pattern, created["id"]), created["id"]


async def test_working_groups_get_their_own_prefix(client_a):
    created = await client_a.post("/projects", json={"objective": "wg", "item_type": "working_group"})
    assert created.json()["id"].startswith("wg")


async def test_ids_are_unique_across_tenants(client_a, client_b):
    first = (await client_a.post("/actions", json={"description": "a"})).json()["id"]
    second = (await client_b.post("/actions", json={"description": "b"})).json()["id"]
    assert first != second


async def test_fifty_concurrent_creates_from_separate_connections_get_unique_ids(committed_api):
    app, sessions = committed_api
    async with sessions() as session:
        user = User(username="committed_concurrent", hashed_password=hash_password("whatever-pw"),
                    must_change_password=False)
        session.add(user)
        await session.commit()
        await session.refresh(user)
    headers = bearer_headers(user)

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test/api/v1",
                                 headers=headers) as client:
        responses = await asyncio.gather(
            *(client.post("/actions", json={"description": f"task {n}"}) for n in range(50))
        )

    assert {r.status_code for r in responses} == {201}
    ids = [r.json()["id"] for r in responses]
    assert len(set(ids)) == 50
