"""In-memory login throttle: N failures per username inside a sliding window lock further attempts.

State is per process (uvicorn worker). It is a second line of defence behind the nginx
``limit_req`` zone on the login endpoint, not a replacement for it.
"""
import time
from collections import defaultdict, deque

MAX_FAILURES = 5
WINDOW_SECONDS = 15 * 60

_failures: dict[str, deque[float]] = defaultdict(deque)


def _recent_failures(username: str, now: float) -> deque[float]:
    window = _failures[username]
    while window and now - window[0] > WINDOW_SECONDS:
        window.popleft()
    return window


def seconds_until_allowed(username: str) -> int:
    """0 when the username may try to log in, otherwise the seconds left on the lock."""
    now = time.monotonic()
    window = _recent_failures(username, now)
    if len(window) < MAX_FAILURES:
        return 0
    return max(1, int(WINDOW_SECONDS - (now - window[0])) + 1)


def record_failure(username: str) -> None:
    _recent_failures(username, time.monotonic()).append(time.monotonic())


def record_success(username: str) -> None:
    _failures.pop(username, None)


def reset() -> None:
    _failures.clear()
