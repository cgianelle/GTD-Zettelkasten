"""Tenant-isolation matrix: user B must never see or touch user A's rows, on any router."""
import pytest

from .entities import ENTITIES, ENTITY_IDS

by_entity = pytest.mark.parametrize("spec", ENTITIES, ids=ENTITY_IDS)


async def _create_as_a(client_a, spec) -> str:
    response = await client_a.post(spec.path, json=spec.create)
    assert response.status_code == 201, response.text
    return response.json()["id"]


@by_entity
async def test_other_tenant_gets_404_on_read(spec, client_a, client_b):
    entity_id = await _create_as_a(client_a, spec)
    assert (await client_b.get(f"{spec.path}/{entity_id}")).status_code == 404


@by_entity
async def test_other_tenant_gets_404_on_update(spec, client_a, client_b):
    entity_id = await _create_as_a(client_a, spec)
    assert (await client_b.patch(f"{spec.path}/{entity_id}", json=spec.patch)).status_code == 404

    unchanged = (await client_a.get(f"{spec.path}/{entity_id}")).json()
    for key, original in spec.create.items():
        assert unchanged[key] == original


@by_entity
async def test_other_tenant_gets_404_on_delete(spec, client_a, client_b):
    entity_id = await _create_as_a(client_a, spec)
    if not spec.deletable:
        pytest.skip(f"{spec.name} has no DELETE endpoint")
    assert (await client_b.delete(f"{spec.path}/{entity_id}")).status_code == 404
    assert (await client_a.get(f"{spec.path}/{entity_id}")).status_code == 200


@by_entity
async def test_other_tenant_gets_404_on_state_transitions(spec, client_a, client_b):
    entity_id = await _create_as_a(client_a, spec)
    before = (await client_a.get(f"{spec.path}/{entity_id}")).json()
    for transition in spec.transitions:
        response = await client_b.post(f"{spec.path}/{entity_id}/{transition}")
        assert response.status_code == 404, transition
    assert (await client_a.get(f"{spec.path}/{entity_id}")).json() == before


@by_entity
async def test_lists_exclude_other_tenants_rows(spec, client_a, client_b):
    entity_id = await _create_as_a(client_a, spec)
    listing_a = (await client_a.get(spec.path)).json()
    assert entity_id in [item["id"] for item in listing_a]
    assert (await client_b.get(spec.path)).json() == []


@by_entity
async def test_owner_can_still_use_their_own_rows(spec, client_a):
    entity_id = await _create_as_a(client_a, spec)
    assert (await client_a.patch(f"{spec.path}/{entity_id}", json=spec.patch)).status_code == 200
    for transition in spec.transitions:
        assert (await client_a.post(f"{spec.path}/{entity_id}/{transition}")).status_code == 200
    if spec.deletable:
        assert (await client_a.delete(f"{spec.path}/{entity_id}")).status_code == 204


class TestAggregateEndpoints:
    async def test_search_graph_summary_and_heatmap_never_cross_tenants(self, client_a, client_b):
        project_id = (await client_a.post("/projects", json={"objective": "Zebra initiative"})).json()["id"]
        await client_a.post("/actions", json={"description": "Zebra task", "project_ids": [project_id]})
        await client_a.post("/waiting-for", json={"description": "Zebra reply", "project_ids": [project_id]})
        await client_a.post("/notes", json={"details": "Zebra note", "reference_ids": [project_id]})
        await client_a.post("/someday", json={"objective": "Zebra someday"})
        await client_a.post("/inbox", json={"content": "Zebra inbox"})
        await client_a.post("/agenda", json={"who": ["z"], "topic": "Zebra topic", "project_id": project_id})
        await client_a.post("/issues", json={"project_id": project_id, "title": "Zebra issue"})

        assert len((await client_a.get("/search", params={"q": "zebra"})).json()) >= 7
        assert len((await client_a.get("/graph")).json()["nodes"]) >= 7

        assert (await client_b.get("/search", params={"q": "zebra"})).json() == []
        assert (await client_b.get("/graph")).json() == {"nodes": [], "edges": []}
        assert set((await client_b.get("/summary")).json().values()) == {0}
        assert (await client_b.get("/heatmap")).json()["entries"] == []
