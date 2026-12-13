from types import SimpleNamespace

from app.models.next_action import NextAction
from app.models.waiting_for import WaitingFor
from app.services.lifecycle import set_status


def an_action(**kwargs) -> NextAction:
    return NextAction(description="d", status="open", completed_at=None, **kwargs)


def test_completing_stamps_once():
    action = an_action()
    set_status(action, "completed")
    first = action.completed_at
    assert first is not None
    set_status(action, "completed")
    assert action.completed_at == first


def test_reopening_clears_the_timestamp():
    action = an_action()
    set_status(action, "completed")
    set_status(action, "open")
    assert action.completed_at is None


def test_removing_keeps_the_history_timestamp():
    action = an_action()
    set_status(action, "completed")
    stamped = action.completed_at
    set_status(action, "removed")
    assert action.completed_at == stamped


def test_waiting_for_uses_resolved_at():
    item = WaitingFor(description="d", status="open", resolved_at=None)
    set_status(item, "received")
    assert item.resolved_at is not None


def test_entities_without_a_closing_timestamp_just_get_the_status():
    thing = SimpleNamespace(status="active")
    set_status(thing, "promoted")
    assert thing.status == "promoted"
