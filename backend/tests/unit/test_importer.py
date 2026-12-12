from app.services.importer import (
    parse_actions,
    parse_agendas,
    parse_all,
    parse_inbox,
    parse_projects,
    parse_someday,
    parse_waiting_for,
)


def test_projects_status_mapping_and_fields():
    md = (
        "## [p3] Website\n**Goal:** Launch it\n**Status:** Never Ending\n**Owner:** Ann, Bob\n"
        "**Target:** 2026-06-30\n**Links:** https://x.test\n"
        "## [wg2] Guild\n**Status:** Mystery\n"
    )
    first, second = parse_projects(md)
    assert (first.id, first.item_type, first.status) == ("p3", "project", "in-progress")
    assert first.objective == "Launch it"
    assert first.raci_responsible == ["Ann", "Bob"]
    assert first.target_date.isoformat() == "2026-06-30"
    assert first.links == ["https://x.test"]
    assert (second.id, second.item_type, second.status) == ("wg2", "working_group", "planning")
    assert any("Unknown status" in w for w in second.warnings)


def test_projects_bullet_links_are_collected():
    md = "## [p1] A\n**Links:**\n- https://a.test\n- https://b.test\n**Status:** Paused\n"
    (project,) = parse_projects(md)
    assert project.links == ["https://a.test", "https://b.test"]
    assert project.status == "paused"


def test_actions_tags_checkbox_and_dates():
    md = (
        "- [ ] Draft email [PROJECT: p3, p4] [DUE: 2026-01-31] [WITH: Sam]\n"
        "- [x] Ship it [DONE: 2026-01-02] [ADDED: 2025-12-01]\n"
        "- not a task\n"
    )
    open_action, done_action = parse_actions(md)
    assert open_action.description == "Draft email"
    assert open_action.project_ids == ["p3", "p4"]
    assert open_action.deadline.isoformat() == "2026-01-31"
    assert open_action.delegates == ["Sam"]
    assert open_action.status == "open"
    assert done_action.status == "completed"
    assert done_action.completed_at.date().isoformat() == "2026-01-02"
    assert done_action.created_at.date().isoformat() == "2025-12-01"


def test_action_with_bad_due_date_warns():
    (action,) = parse_actions("- [ ] Thing [DUE: soon-ish]\n")
    assert action.deadline is None
    assert any("due date" in w for w in action.warnings)


def test_agendas_group_by_heading_and_skip_completed():
    md = "## Sam & Priya\n- [ ] Budget [PROJECT: p3] [DATE: 3/26/2026]\n- [x] Done already\n"
    (item,) = parse_agendas(md)
    assert item.who == ["Sam", "Priya"]
    assert item.project_id == "p3"
    assert item.date.isoformat() == "2026-03-26"


def test_parse_all_collects_warnings_and_counts():
    preview = parse_all({
        "projects": "## [p1] A\n**Status:** ???\n",
        "actions": "- [ ] x\n",
    })
    assert len(preview.projects) == 1 and len(preview.actions) == 1
    assert any("Unknown status" in w for w in preview.all_warnings)


def test_empty_inputs_parse_to_nothing():
    assert parse_projects("") == []
    assert parse_actions("") == []
    assert parse_waiting_for("") == []
    assert parse_someday("") == []
    assert parse_inbox("") == []
