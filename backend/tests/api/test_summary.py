async def test_summary_counts_only_open_items_of_the_caller(client_a, client_b):
    project_id = (await client_a.post("/projects", json={"objective": "P"})).json()["id"]
    await client_a.post("/projects", json={"objective": "Archived"})
    done_id = (await client_a.post("/actions", json={"description": "done"})).json()["id"]
    await client_a.post("/actions", json={"description": "open", "project_ids": [project_id]})
    await client_a.post(f"/actions/{done_id}/complete")
    await client_a.post("/waiting-for", json={"description": "w"})
    await client_a.post("/someday", json={"objective": "s"})
    await client_a.post("/inbox", json={"content": "i"})
    await client_a.post("/agenda", json={"who": ["x"], "topic": "t"})
    await client_a.post("/notes", json={"details": "n"})
    await client_b.post("/actions", json={"description": "someone else's"})

    response = await client_a.get("/summary")

    assert response.status_code == 200
    assert response.json() == {
        "inbox_open": 1,
        "actions_open": 1,
        "waiting_for_open": 1,
        "projects_active": 2,
        "someday_active": 1,
        "agenda_open": 1,
        "notes_total": 1,
    }


async def test_summary_for_a_new_user_is_all_zero(client_a):
    response = await client_a.get("/summary")
    assert response.status_code == 200
    assert set(response.json().values()) == {0}


async def test_summary_on_a_fresh_connection_per_request(committed_api):
    """Regression for ARCH-5: with real per-request sessions (no pre-opened connection), running the
    counts concurrently on one AsyncSession is rejected by SQLAlchemy."""
    import httpx

    from app.models.user import User
    from app.services.auth import hash_password
    from tests.conftest import bearer_headers

    app, sessions = committed_api
    async with sessions() as session:
        user = User(username="committed_summary", hashed_password=hash_password("whatever-pw"),
                    must_change_password=False)
        session.add(user)
        await session.commit()
        await session.refresh(user)

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test/api/v1",
                                 headers=bearer_headers(user)) as client:
        response = await client.get("/summary")

    assert response.status_code == 200
    assert set(response.json().values()) == {0}
