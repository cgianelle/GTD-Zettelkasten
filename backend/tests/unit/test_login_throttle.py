from app.services import login_throttle


def test_username_locks_after_max_failures():
    for _ in range(login_throttle.MAX_FAILURES - 1):
        login_throttle.record_failure("alice")
    assert login_throttle.seconds_until_allowed("alice") == 0
    login_throttle.record_failure("alice")
    assert login_throttle.seconds_until_allowed("alice") > 0


def test_other_usernames_are_unaffected():
    for _ in range(login_throttle.MAX_FAILURES):
        login_throttle.record_failure("alice")
    assert login_throttle.seconds_until_allowed("bob") == 0


def test_success_clears_the_counter():
    for _ in range(login_throttle.MAX_FAILURES - 1):
        login_throttle.record_failure("alice")
    login_throttle.record_success("alice")
    login_throttle.record_failure("alice")
    assert login_throttle.seconds_until_allowed("alice") == 0


def test_failures_expire_after_the_window(monkeypatch):
    for _ in range(login_throttle.MAX_FAILURES):
        login_throttle.record_failure("alice")
    real = login_throttle.time.monotonic()
    monkeypatch.setattr(login_throttle.time, "monotonic", lambda: real + login_throttle.WINDOW_SECONDS + 1)
    assert login_throttle.seconds_until_allowed("alice") == 0
