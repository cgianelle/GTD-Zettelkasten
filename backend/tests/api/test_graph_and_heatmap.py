import pytest


async def test_graph_has_nodes_and_edges_for_linked_entities(client_a):
    project = (await client_a.post("/projects", json={"objective": "Launch", "name": "Launch pad"})).json()["id"]
    other = (await client_a.post("/projects", json={"objective": "Other", "related_ids": []})).json()["id"]
    await client_a.patch(f"/projects/{project}", json={"related_ids": [other]})
    action = (await client_a.post("/actions", json={"description": "Do it", "project_ids": [project]})).json()["id"]
    note = (await client_a.post("/notes", json={"details": "Idea", "reference_ids": [action]})).json()["id"]

    graph = (await client_a.get("/graph")).json()

    nodes = {n["id"]: n for n in graph["nodes"]}
    assert nodes[project]["label"] == "Launch pad"
    assert nodes[project]["entity_type"] == "project"
    assert nodes[action]["entity_type"] == "action"
    edges = {(e["source"], e["target"], e["edge_type"]) for e in graph["edges"]}
    assert (action, project, "belongs_to") in edges
    assert (note, action, "references") in edges
    assert (project, other, "related") in edges


async def test_graph_drops_edges_to_entities_that_are_not_in_it(client_a):
    await client_a.post("/actions", json={"description": "orphan link", "project_ids": ["p999"]})
    assert (await client_a.get("/graph")).json()["edges"] == []


async def test_graph_hides_closed_items_unless_archived_are_requested(client_a):
    action = (await client_a.post("/actions", json={"description": "done soon"})).json()["id"]
    await client_a.post(f"/actions/{action}/complete")
    assert action not in [n["id"] for n in (await client_a.get("/graph")).json()["nodes"]]
    with_archived = (await client_a.get("/graph", params={"include_archived": True})).json()["nodes"]
    assert action in [n["id"] for n in with_archived]


async def test_working_groups_use_their_item_type_as_entity_type(client_a):
    wg = (await client_a.post("/projects", json={"objective": "wg", "item_type": "working_group"})).json()["id"]
    node = next(n for n in (await client_a.get("/graph")).json()["nodes"] if n["id"] == wg)
    assert node["entity_type"] == "working_group"


@pytest.mark.parametrize("period,buckets", [("this_week", 5), ("4w", 4), ("3m", 3), ("6m", 6), ("12m", 12)])
async def test_heatmap_counts_recent_activity_in_the_latest_bucket(client_a, period, buckets):
    project = (await client_a.post("/projects", json={"objective": "Busy project"})).json()["id"]
    await client_a.post("/actions", json={"description": "a", "project_ids": [project]})
    await client_a.post("/notes", json={"details": "n", "reference_ids": [project]})

    heat = (await client_a.get("/heatmap", params={"period": period})).json()

    assert len(heat["bucket_labels"]) == buckets
    (entry,) = heat["entries"]
    assert entry["project_id"] == project
    assert entry["total"] == 2
    assert sum(entry["buckets"]) == 2


async def test_heatmap_without_projects_is_empty(client_a):
    heat = (await client_a.get("/heatmap")).json()
    assert heat["entries"] == [] and len(heat["bucket_labels"]) == 3
