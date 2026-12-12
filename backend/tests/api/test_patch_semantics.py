"""PATCH applies exactly the fields sent: null clears nullable fields, omission leaves them alone."""
import pytest


async def test_null_clears_a_nullable_field(client_a):
    created = (await client_a.post("/actions", json={"description": "x", "deadline": "2026-05-01"})).json()
    response = await client_a.patch(f"/actions/{created['id']}", json={"deadline": None})
    assert response.status_code == 200
    assert response.json()["deadline"] is None


async def test_omitted_fields_are_left_untouched(client_a):
    created = (await client_a.post("/actions", json={"description": "x", "deadline": "2026-05-01",
                                                      "tags": ["a"]})).json()
    response = await client_a.patch(f"/actions/{created['id']}", json={"description": "y"})
    assert response.json()["deadline"] == "2026-05-01"
    assert response.json()["tags"] == ["a"]


@pytest.mark.parametrize("path,payload,field", [
    ("/projects", {"objective": "o", "target_date": "2026-01-01", "name": "N"}, "target_date"),
    ("/projects", {"objective": "o", "name": "N"}, "name"),
    ("/waiting-for", {"description": "d", "follow_up_date": "2026-01-01"}, "follow_up_date"),
    ("/agenda", {"who": ["a"], "topic": "t", "project_id": "p1", "notes": "n", "date": "2026-01-01"}, "project_id"),
    ("/agenda", {"who": ["a"], "topic": "t", "notes": "n"}, "notes"),
    ("/issues", {"project_id": "p1", "title": "t", "description": "d"}, "description"),
])
async def test_each_nullable_field_can_be_cleared(client_a, path, payload, field):
    created = (await client_a.post(path, json=payload)).json()
    response = await client_a.patch(f"{path}/{created['id']}", json={field: None})
    assert response.status_code == 200
    assert response.json()[field] is None


@pytest.mark.parametrize("path,payload,field", [
    ("/actions", {"description": "d"}, "description"),
    ("/actions", {"description": "d"}, "status"),
    ("/projects", {"objective": "o"}, "objective"),
    ("/notes", {"details": "d"}, "date"),
    ("/inbox", {"content": "c"}, "content"),
])
async def test_null_for_a_required_field_is_a_422_not_a_500(client_a, path, payload, field):
    created = (await client_a.post(path, json=payload)).json()
    response = await client_a.patch(f"{path}/{created['id']}", json={field: None})
    assert response.status_code == 422


async def test_status_completed_via_patch_sets_completed_at(client_a):
    created = (await client_a.post("/actions", json={"description": "x"})).json()
    response = await client_a.patch(f"/actions/{created['id']}", json={"status": "completed"})
    assert response.json()["status"] == "completed"
    assert response.json()["completed_at"] is not None


async def test_reopening_via_patch_clears_completed_at(client_a):
    created = (await client_a.post("/actions", json={"description": "x"})).json()
    await client_a.post(f"/actions/{created['id']}/complete")
    response = await client_a.patch(f"/actions/{created['id']}", json={"status": "open"})
    assert response.json()["completed_at"] is None


async def test_waiting_for_received_via_patch_sets_resolved_at(client_a):
    created = (await client_a.post("/waiting-for", json={"description": "x"})).json()
    response = await client_a.patch(f"/waiting-for/{created['id']}", json={"status": "received"})
    assert response.json()["resolved_at"] is not None


async def test_issue_done_sets_and_reopening_clears_resolved_at(client_a):
    created = (await client_a.post("/issues", json={"project_id": "p1", "title": "t"})).json()
    done = await client_a.patch(f"/issues/{created['id']}", json={"status": "done"})
    assert done.json()["resolved_at"] is not None
    reopened = await client_a.patch(f"/issues/{created['id']}", json={"status": "todo"})
    assert reopened.json()["resolved_at"] is None


async def test_creating_an_already_completed_action_stamps_completed_at(client_a):
    created = (await client_a.post("/actions", json={"description": "x", "status": "completed"})).json()
    assert created["completed_at"] is not None


@pytest.mark.parametrize("path,payload", [
    ("/projects", {"objective": "o", "status": "banana"}),
    ("/projects", {"objective": "o", "item_type": "banana"}),
    ("/actions", {"description": "d", "status": "banana"}),
    ("/waiting-for", {"description": "d", "status": "banana"}),
    ("/someday", {"objective": "o", "status": "banana"}),
    ("/inbox", {"content": "c", "status": "banana"}),
    ("/issues", {"project_id": "p1", "title": "t", "status": "banana"}),
])
async def test_unknown_status_or_type_is_rejected_on_create(client_a, path, payload):
    assert (await client_a.post(path, json=payload)).status_code == 422


async def test_unknown_status_is_rejected_on_patch(client_a):
    created = (await client_a.post("/projects", json={"objective": "o"})).json()
    response = await client_a.patch(f"/projects/{created['id']}", json={"status": "banana"})
    assert response.status_code == 422


async def test_item_type_cannot_change_after_creation(client_a):
    created = (await client_a.post("/projects", json={"objective": "o"})).json()
    response = await client_a.patch(f"/projects/{created['id']}", json={"item_type": "working_group"})
    assert response.status_code == 200
    assert response.json()["item_type"] == "project"


async def test_status_filter_rejects_unknown_values(client_a):
    assert (await client_a.get("/actions", params={"status": "banana"})).status_code == 422


async def test_array_filters_match_exact_members(client_a):
    await client_a.post("/actions", json={"description": "tagged", "tags": ["alpha"], "project_ids": ["p1"]})
    await client_a.post("/actions", json={"description": "other", "tags": ["beta"], "project_ids": ["p2"]})
    by_tag = (await client_a.get("/actions", params={"tag": "alpha"})).json()
    by_project = (await client_a.get("/actions", params={"project_id": "p2"})).json()
    assert [a["description"] for a in by_tag] == ["tagged"]
    assert [a["description"] for a in by_project] == ["other"]


async def test_search_treats_percent_and_underscore_literally(client_a):
    await client_a.post("/inbox", json={"content": "100% done"})
    await client_a.post("/inbox", json={"content": "plain text"})
    assert len((await client_a.get("/search", params={"q": "%"})).json()) == 1
    assert len((await client_a.get("/search", params={"q": "_"})).json()) == 0
