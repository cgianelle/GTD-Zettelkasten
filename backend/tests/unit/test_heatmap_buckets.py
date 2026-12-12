from datetime import datetime, timezone

from app.services.heatmap_buckets import (
    compute_buckets,
    floor_to_monday,
    resolve_period,
    subtract_months,
)

UTC = timezone.utc


def test_floor_to_monday_from_midweek_and_sunday():
    assert floor_to_monday(datetime(2026, 3, 18, 15, 30, tzinfo=UTC)) == datetime(2026, 3, 16, tzinfo=UTC)
    assert floor_to_monday(datetime(2026, 3, 22, 23, 59, tzinfo=UTC)) == datetime(2026, 3, 16, tzinfo=UTC)


def test_subtract_months_rolls_over_the_year():
    assert subtract_months(datetime(2026, 2, 15, 9, tzinfo=UTC), 3) == datetime(2025, 11, 1, tzinfo=UTC)


def test_monthly_buckets_end_with_the_current_month_and_roll_over_year():
    buckets = compute_buckets(datetime(2026, 1, 20, tzinfo=UTC), use_weeks=False, n_buckets=3)
    assert [label for _, label in buckets] == ["Nov 2025", "Dec 2025", "Jan 2026"]
    assert buckets[0][0] == datetime(2025, 11, 1, tzinfo=UTC)


def test_weekly_buckets_start_on_mondays():
    buckets = compute_buckets(datetime(2026, 3, 18, tzinfo=UTC), use_weeks=True, n_buckets=4)
    assert len(buckets) == 4
    assert all(start.weekday() == 0 for start, _ in buckets)
    assert buckets[-1][0] == datetime(2026, 3, 16, tzinfo=UTC)


def test_resolve_period_this_week_has_five_workday_buckets():
    period = resolve_period("this_week", datetime(2026, 3, 18, 10, tzinfo=UTC))
    assert len(period.bucket_starts) == 5
    assert period.start_date == datetime(2026, 3, 16, tzinfo=UTC)
    assert period.bucket_labels[0].startswith("Mon")


def test_resolve_period_unknown_value_falls_back_to_three_months():
    period = resolve_period("nonsense", datetime(2026, 3, 18, tzinfo=UTC))
    assert len(period.bucket_starts) == 3


def test_resolve_period_sizes():
    now = datetime(2026, 3, 18, tzinfo=UTC)
    assert {p: len(resolve_period(p, now).bucket_starts) for p in ("4w", "3m", "6m", "12m")} == {
        "4w": 4, "3m": 3, "6m": 6, "12m": 12,
    }
