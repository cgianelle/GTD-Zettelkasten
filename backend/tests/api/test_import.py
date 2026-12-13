"""Import: ownership scoping (ARCH-2), re-keying on global-ID collisions, atomic sequence resync."""
PROJECTS_MD = """\
## [p3] Launch the website
**Goal:** Launch the website
**Status:** In Progress

## [wg8] Platform guild
**Goal:** Run the guild
"""
ACTIONS_MD = "- [ ] Draft launch email [PROJECT: p3] [DUE: 2026-01-31]\n- [ ] Unrelated chore\n"
AGENDAS_MD = "## Sam\n- [ ] Discuss launch [PROJECT: p3]\n"


def _files(**contents: str) -> dict:
    return {key: (f"{key}.md", text.encode(), "text/markdown") for key, text in contents.items()}


async def _commit(client, **contents: str):
    response = await client.post("/import/commit", files=_files(**contents))
    assert response.status_code == 200, response.text
    return response.json()


async def test_commit_imports_projects_with_their_file_ids(client_a):
    result = await _commit(client_a, projects=PROJECTS_MD, actions=ACTIONS_MD)

    assert result["projects_imported"] == 2
    assert result["actions_imported"] == 2
    assert result["project_id_map"] == {}
    ids = {p["id"] for p in (await client_a.get("/projects")).json()}
    assert ids == {"p3", "wg8"}


async def test_reimport_by_the_same_user_skips_their_own_projects(client_a):
    await _commit(client_a, projects=PROJECTS_MD)
    again = await _commit(client_a, projects=PROJECTS_MD)

    assert again["projects_imported"] == 0
    assert again["projects_skipped"] == 2
    assert len((await client_a.get("/projects")).json()) == 2


async def test_two_users_importing_the_same_file_both_get_every_project(client_a, client_b):
    await _commit(client_a, projects=PROJECTS_MD)
    result_b = await _commit(client_b, projects=PROJECTS_MD)

    assert result_b["projects_imported"] == 2
    assert result_b["projects_skipped"] == 0
    assert set(result_b["project_id_map"]) == {"p3", "wg8"}
    ids_b = {p["id"] for p in (await client_b.get("/projects")).json()}
    assert len(ids_b) == 2
    assert ids_b.isdisjoint({"p3", "wg8"})
    assert {p["id"] for p in (await client_a.get("/projects")).json()} == {"p3", "wg8"}


async def test_rekeyed_project_references_in_the_same_import_are_rewritten(client_a, client_b):
    await _commit(client_a, projects=PROJECTS_MD)
    result_b = await _commit(client_b, projects=PROJECTS_MD, actions=ACTIONS_MD, agendas=AGENDAS_MD)

    new_p3 = result_b["project_id_map"]["p3"]
    actions = (await client_b.get("/actions")).json()
    launch = next(a for a in actions if a["description"] == "Draft launch email")
    assert launch["project_ids"] == [new_p3]
    agenda = (await client_b.get("/agenda")).json()
    assert agenda[0]["project_id"] == new_p3


async def test_import_response_never_names_another_users_project_content(client_a, client_b):
    await _commit(client_a, projects="## [p3] Secret merger\n**Goal:** Acquire a competitor\n")
    result_b = await _commit(client_b, projects="## [p3] Mine\n**Goal:** My own goal\n")

    assert "Secret" not in str(result_b) and "competitor" not in str(result_b)
    assert not any("Skipped duplicate" in warning for warning in result_b["warnings"])


async def test_import_then_create_does_not_collide(client_a):
    await _commit(client_a, projects=PROJECTS_MD, actions=ACTIONS_MD)
    created = await client_a.post("/actions", json={"description": "after import"})
    assert created.status_code == 201


async def test_duplicate_ids_inside_one_file_are_skipped_not_a_500(client_a):
    doubled = PROJECTS_MD + "\n## [p3] Same ID again\n**Goal:** Duplicate\n"
    result = await _commit(client_a, projects=doubled)
    assert result["projects_imported"] == 2
    assert result["projects_skipped"] == 1


async def test_preview_does_not_write_anything(client_a):
    response = await client_a.post("/import/preview", files=_files(projects=PROJECTS_MD, actions=ACTIONS_MD))
    assert response.json()["projects"] == 2
    assert (await client_a.get("/projects")).json() == []


async def test_binary_upload_is_rejected(client_a):
    response = await client_a.post(
        "/import/preview", files={"projects": ("p.md", b"\x00\x01\x02binary", "application/octet-stream")}
    )
    assert response.status_code == 400


async def test_oversized_upload_is_rejected(client_a):
    response = await client_a.post(
        "/import/preview", files={"projects": ("p.md", b"a" * (5 * 1024 * 1024 + 1), "text/markdown")}
    )
    assert response.status_code == 413
