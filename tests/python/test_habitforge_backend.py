"""
Comprehensive automated pytest suite for HabitForge:
- Deterministic Python habit/streak/calendar/goal/challenge/analytics/report engine
- Input validation & path-traversal security confinement
- Atomic local JSON storage & corrupt-file quarantine recovery
- Every Django REST API module end-to-end via Django Client (Zero Database)
- Flask specialized analytics & report service via Flask test_client()
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import pytest

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
PYLIBS_DIR = ROOT_DIR / ".pylibs"
if PYLIBS_DIR.is_dir() and str(PYLIBS_DIR) not in sys.path:
    sys.path.insert(0, str(PYLIBS_DIR))
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "backend_django.settings")

import django

django.setup()

from django.conf import settings as django_settings
from django.test import Client

from flask_analytics.app import app as flask_app
from habitforge_api.engine import (
    add_days,
    calculate_daily_summary,
    calculate_goal_progress,
    calculate_habit_stats,
    diff_days,
    get_days_in_month,
    is_habit_scheduled_on_date,
    is_leap_year,
)
from habitforge_api.storage import LocalJsonStorage
from habitforge_api.validators import (
    resolve_confined_file,
    validate_habit_payload,
    validate_log_payload,
)


@pytest.fixture()
def isolated_data_dir(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    data_dir = tmp_path / "HabitForgeData"
    monkeypatch.setattr(django_settings, "DATA_ROOT", data_dir)
    # Point Flask URL to an unused port during Django unit tests to test deterministic fallback too
    monkeypatch.setattr(django_settings, "FLASK_ANALYTICS_URL", "http://127.0.0.1:19999")
    return data_dir


@pytest.fixture()
def anon_client(isolated_data_dir: Path) -> Client:
    return Client()


@pytest.fixture()
def api_client(isolated_data_dir: Path) -> Client:
    c = Client()
    reg = c.post(
        "/api/auth/register",
        data=json.dumps({
            "name": "Test Builder",
            "email": "builder@habitforge.local",
            "password": "CalmPassword123!",
        }),
        content_type="application/json",
    )
    assert reg.status_code == 201
    token = reg.json()["token"]
    return Client(HTTP_AUTHORIZATION=f"Bearer {token}")


# ---------------------------------------------------------------------------
# 1. Deterministic Engine Tests (Leap Years, Rest Days, Schedules, Partial Logs)
# ---------------------------------------------------------------------------
def test_engine_leap_year_and_date_boundaries():
    assert is_leap_year(2024) is True
    assert is_leap_year(2025) is False
    assert is_leap_year(2000) is True
    assert is_leap_year(1900) is False
    assert get_days_in_month(2024, 2) == 29
    assert get_days_in_month(2026, 2) == 28
    assert add_days("2024-02-28", 1) == "2024-02-29"
    assert add_days("2024-02-29", 1) == "2024-03-01"
    assert diff_days("2024-02-28", "2024-03-01") == 2


def test_engine_weekday_rest_days_preserve_streak():
    habit = {
        "id": "h_wkday",
        "name": "Deep Work",
        "trackingType": "boolean",
        "targetValue": 1,
        "schedule": {"type": "weekdays"},
        "startDate": "2026-06-01",
        "archived": False,
    }
    # Fri 2026-06-05 -> Sat/Sun rest -> Mon 2026-06-08
    assert is_habit_scheduled_on_date(habit, "2026-06-05") is True
    assert is_habit_scheduled_on_date(habit, "2026-06-06") is False
    assert is_habit_scheduled_on_date(habit, "2026-06-07") is False
    assert is_habit_scheduled_on_date(habit, "2026-06-08") is True

    logs = [
        {"id": "1", "habitId": "h_wkday", "date": "2026-06-04", "completed": True, "value": 1},
        {"id": "2", "habitId": "h_wkday", "date": "2026-06-05", "completed": True, "value": 1},
        {"id": "3", "habitId": "h_wkday", "date": "2026-06-08", "completed": True, "value": 1},
    ]
    stats = calculate_habit_stats(habit, logs, "2026-06-08", week_start=1)
    assert stats["currentStreak"] == 3
    assert stats["longestStreak"] == 3
    assert stats["totalCompletions"] == 3


def test_engine_monthly_and_times_per_week_schedules():
    monthly = {
        "id": "h_m",
        "trackingType": "boolean",
        "targetValue": 1,
        "schedule": {"type": "monthly_days", "daysOfMonth": [1, 15]},
        "startDate": "2026-01-01",
    }
    assert is_habit_scheduled_on_date(monthly, "2026-01-01") is True
    assert is_habit_scheduled_on_date(monthly, "2026-01-15") is True
    assert is_habit_scheduled_on_date(monthly, "2026-01-16") is False

    tpw = {
        "id": "h_tpw",
        "trackingType": "boolean",
        "targetValue": 1,
        "schedule": {"type": "times_per_week", "timesPerWeek": 2},
        "startDate": "2026-06-01",
    }
    logs = [
        {"id": "a", "habitId": "h_tpw", "date": "2026-06-01", "completed": True, "value": 1},
        {"id": "b", "habitId": "h_tpw", "date": "2026-06-03", "completed": True, "value": 1},
        {"id": "c", "habitId": "h_tpw", "date": "2026-06-09", "completed": True, "value": 1},
        {"id": "d", "habitId": "h_tpw", "date": "2026-06-11", "completed": True, "value": 1},
    ]
    stats = calculate_habit_stats(tpw, logs, "2026-06-12", week_start=1)
    assert stats["currentStreak"] == 2
    assert stats["weeklyConsistency"] == 100


def test_engine_partial_progress_and_archived_exclusion():
    habits = [
        {"id": "h1", "trackingType": "boolean", "targetValue": 1, "schedule": {"type": "daily"}, "startDate": "2026-01-01", "archived": False},
        {"id": "h2", "trackingType": "quantity", "targetValue": 8, "schedule": {"type": "daily"}, "startDate": "2026-01-01", "archived": False},
        {"id": "h3", "trackingType": "boolean", "targetValue": 1, "schedule": {"type": "daily"}, "startDate": "2026-01-01", "archived": True},
    ]
    logs = [
        {"id": "l1", "habitId": "h1", "date": "2026-06-10", "completed": True, "value": 1},
        {"id": "l2", "habitId": "h2", "date": "2026-06-10", "completed": False, "value": 4},
    ]
    summary = calculate_daily_summary(habits, logs, "2026-06-10")
    assert summary["scheduledCount"] == 2
    assert summary["completedCount"] == 1
    assert summary["completionPercentage"] == 75


# ---------------------------------------------------------------------------
# 2. Validation, Security Confinement & Corrupt File Recovery Tests
# ---------------------------------------------------------------------------
def test_validators_reject_bad_inputs_and_path_traversal(tmp_path: Path):
    ok, errs = validate_habit_payload({"name": "", "trackingType": "invalid", "startDate": "2026-02-30"})
    assert ok is False
    assert len(errs) >= 3

    ok_log, _ = validate_log_payload({"date": "not-a-date", "value": -5})
    assert ok_log is False

    base = tmp_path / "backups"
    base.mkdir()
    assert resolve_confined_file(base, "../settings.json") is None
    assert resolve_confined_file(base, "/etc/passwd") is None
    assert resolve_confined_file(base, "backup_valid.json") == (base / "backup_valid.json").resolve()


def test_storage_recovers_from_corrupt_json_file(isolated_data_dir: Path):
    storage = LocalJsonStorage(isolated_data_dir)
    storage.load_store()  # initialize files
    goals_file = isolated_data_dir / "goals.json"
    goals_file.write_text("{corrupt json!!!", encoding="utf-8")

    recovered = storage.load_store()
    assert isinstance(recovered["goals"], list)
    # Corrupt original must be quarantined in backups/
    quarantined = list((isolated_data_dir / "backups").glob("corrupt_goals.json_*.bak"))
    assert len(quarantined) == 1


# ---------------------------------------------------------------------------
# 3. End-to-End Django REST API Tests for Every Major Module (Zero Database)
# ---------------------------------------------------------------------------
def test_django_health_and_zero_database(anon_client: Client):
    assert django_settings.DATABASES == {}
    resp = anon_client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["ok"] is True
    assert body["backend"] == "django"


def test_django_local_auth_registration_login_logout_and_protection(
    anon_client: Client, isolated_data_dir: Path
):
    # Initial status reports no accounts and unauthenticated
    status_before = anon_client.get("/api/auth/status")
    assert status_before.status_code == 200
    assert status_before.json()["hasAccounts"] is False
    assert status_before.json()["authenticated"] is False

    # Protected mutations reject unauthenticated callers with 401
    unauth_create = anon_client.post(
        "/api/habits",
        data=json.dumps({"name": "Unauthorized Habit", "category": "Health", "trackingType": "boolean", "startDate": "2026-06-01", "schedule": {"type": "daily"}}),
        content_type="application/json",
    )
    assert unauth_create.status_code == 401
    assert anon_client.get("/api/auth/me").status_code == 401

    # Reject short password
    weak = anon_client.post(
        "/api/auth/register",
        data=json.dumps({"name": "Alex", "email": "alex@example.com", "password": "short"}),
        content_type="application/json",
    )
    assert weak.status_code == 400

    # Register valid local account
    reg = anon_client.post(
        "/api/auth/register",
        data=json.dumps({"name": "Alex", "email": "alex@example.com", "password": "StrongPassword99!"}),
        content_type="application/json",
    )
    assert reg.status_code == 201
    token = reg.json()["token"]
    assert reg.json()["user"]["email"] == "alex@example.com"
    assert "passwordHash" not in reg.json()["user"]

    # Confirm accounts.json stores salted scrypt hash (never plaintext)
    accounts_raw = (isolated_data_dir / "accounts.json").read_text(encoding="utf-8")
    assert "StrongPassword99!" not in accounts_raw
    assert "scrypt$16384$8$1$" in accounts_raw

    # Reject duplicate email
    dup = anon_client.post(
        "/api/auth/register",
        data=json.dumps({"name": "Alex 2", "email": "ALEX@example.com", "password": "StrongPassword99!"}),
        content_type="application/json",
    )
    assert dup.status_code == 409

    # Reject wrong password on login
    bad_login = anon_client.post(
        "/api/auth/login",
        data=json.dumps({"email": "alex@example.com", "password": "WrongPassword123!"}),
        content_type="application/json",
    )
    assert bad_login.status_code == 401

    # Valid login issues fresh Bearer token
    good_login = anon_client.post(
        "/api/auth/login",
        data=json.dumps({"email": "alex@example.com", "password": "StrongPassword99!"}),
        content_type="application/json",
    )
    assert good_login.status_code == 200
    login_token = good_login.json()["token"]

    # Authenticated /api/auth/me succeeds
    me = anon_client.get("/api/auth/me", HTTP_AUTHORIZATION=f"Bearer {login_token}")
    assert me.status_code == 200
    assert me.json()["user"]["name"] == "Alex"

    # Logout revokes token immediately
    out = anon_client.post("/api/auth/logout", HTTP_AUTHORIZATION=f"Bearer {login_token}")
    assert out.status_code == 200
    after_logout = anon_client.get("/api/auth/me", HTTP_AUTHORIZATION=f"Bearer {login_token}")
    assert after_logout.status_code == 401
    assert token != login_token


def test_django_habits_builder_tracker_and_streaks_workflow(api_client: Client):
    # Reject invalid habit
    bad = api_client.post(
        "/api/habits",
        data=json.dumps({"name": "", "category": "Health", "trackingType": "boolean", "startDate": "bad", "schedule": {"type": "daily"}}),
        content_type="application/json",
    )
    assert bad.status_code == 400

    # Create valid quantitative habit
    create = api_client.post(
        "/api/habits",
        data=json.dumps({
            "name": "Evening Mobility",
            "description": "15 minutes of gentle stretching",
            "category": "Fitness",
            "trackingType": "duration",
            "targetValue": 15,
            "unit": "min",
            "schedule": {"type": "daily"},
            "startDate": "2026-06-01",
            "color": "#493B54",
        }),
        content_type="application/json",
    )
    assert create.status_code == 201
    habit_id = create.json()["habit"]["id"]

    # Log partial and then complete
    partial = api_client.post(
        f"/api/habits/{habit_id}/logs",
        data=json.dumps({"date": "2026-06-02", "value": 8, "note": "Halfway"}),
        content_type="application/json",
    )
    assert partial.status_code == 200
    assert partial.json()["log"]["completed"] is False

    complete = api_client.post(
        f"/api/habits/{habit_id}/logs",
        data=json.dumps({"date": "2026-06-02", "value": 15, "completed": True}),
        content_type="application/json",
    )
    assert complete.status_code == 200
    assert complete.json()["log"]["completed"] is True

    # Verify streak calculation endpoint
    streaks = api_client.get("/api/habits/streaks?today=2026-06-02")
    assert streaks.status_code == 200
    match = next(item for item in streaks.json()["streaks"] if item["habit"]["id"] == habit_id)
    assert match["stats"]["currentStreak"] == 1

    # Archive & delete
    arch = api_client.post(f"/api/habits/{habit_id}/archive")
    assert arch.status_code == 200
    assert arch.json()["habit"]["archived"] is True

    delete = api_client.delete(f"/api/habits/{habit_id}")
    assert delete.status_code == 200


def test_django_goals_and_breakdown_studio_workflow(api_client: Client):
    created = api_client.post(
        "/api/goals",
        data=json.dumps({
            "title": "Publish Engineering Handbook",
            "description": "Write 4 core chapters",
            "category": "Learning",
            "priority": "high",
            "deadline": "2026-12-31",
            "measurementMode": "milestones",
            "milestones": [
                {
                    "id": "m1",
                    "title": "Draft Part 1",
                    "completed": False,
                    "tasks": [
                        {"id": "t1", "title": "Outline", "kind": "task", "completed": True},
                        {"id": "t2", "title": "First Draft", "kind": "weekly_target", "completed": False},
                    ],
                }
            ],
        }),
        content_type="application/json",
    )
    assert created.status_code == 201
    assert created.json()["progress"]["percentage"] == 50
    goal_id = created.json()["goal"]["id"]

    # Complete remaining task and verify 100% progress
    patched = api_client.patch(
        f"/api/goals/{goal_id}",
        data=json.dumps({
            "milestones": [
                {
                    "id": "m1",
                    "title": "Draft Part 1",
                    "completed": True,
                    "tasks": [
                        {"id": "t1", "title": "Outline", "kind": "task", "completed": True},
                        {"id": "t2", "title": "First Draft", "kind": "weekly_target", "completed": True},
                    ],
                }
            ]
        }),
        content_type="application/json",
    )
    assert patched.status_code == 200
    assert patched.json()["progress"]["percentage"] == 100

    assert api_client.delete(f"/api/goals/{goal_id}").status_code == 200


def test_django_routines_challenges_journal_timer_reminders_workflow(api_client: Client):
    # Routine + step toggle
    rt = api_client.post(
        "/api/routines",
        data=json.dumps({
            "name": "Study Launch",
            "kind": "study",
            "steps": [{"id": "s1", "title": "Clear desk", "time": "09:00", "durationMinutes": 5}],
        }),
        content_type="application/json",
    )
    assert rt.status_code == 201
    rt_id = rt.json()["routine"]["id"]
    toggled = api_client.post(
        f"/api/routines/{rt_id}/toggle-step",
        data=json.dumps({"stepId": "s1", "date": "2026-06-10"}),
        content_type="application/json",
    )
    assert toggled.status_code == 200
    assert "s1" in toggled.json()["routine"]["completions"]["2026-06-10"]

    # Challenge + check-in
    ch = api_client.post(
        "/api/challenges",
        data=json.dumps({
            "title": "7-Day Focus Sprint",
            "durationDays": 7,
            "startDate": "2026-06-01",
            "dailyRequirement": "1 pomodoro",
        }),
        content_type="application/json",
    )
    assert ch.status_code == 201
    ch_id = ch.json()["challenge"]["id"]
    ch_log = api_client.post(
        f"/api/challenges/{ch_id}/toggle-date",
        data=json.dumps({"date": "2026-06-01"}),
        content_type="application/json",
    )
    assert ch_log.status_code == 200
    assert ch_log.json()["progress"]["completedCount"] == 1

    # Journal entry + search
    jr = api_client.post(
        "/api/journal",
        data=json.dumps({
            "date": "2026-06-10",
            "title": "Calm afternoon review",
            "content": "Completed study launch smoothly.",
            "mood": "calm",
            "tags": ["study", "clarity"],
        }),
        content_type="application/json",
    )
    assert jr.status_code == 201
    search = api_client.get("/api/journal?q=afternoon&mood=calm")
    assert search.status_code == 200
    assert len(search.json()["journal"]) >= 1

    # Timer session
    ts = api_client.post(
        "/api/timer/sessions",
        data=json.dumps({
            "mode": "pomodoro",
            "label": "Testing Suite",
            "durationSeconds": 1500,
            "completedSeconds": 1500,
            "completed": True,
            "date": "2026-06-10",
        }),
        content_type="application/json",
    )
    assert ts.status_code == 201

    # Reminder
    rem = api_client.post(
        "/api/reminders",
        data=json.dumps({
            "title": "Hydration cue",
            "time": "14:00",
            "daysOfWeek": [1, 2, 3, 4, 5],
        }),
        content_type="application/json",
    )
    assert rem.status_code == 201
    rem_id = rem.json()["reminder"]["id"]
    assert api_client.patch(
        f"/api/reminders/{rem_id}",
        data=json.dumps({"enabled": False}),
        content_type="application/json",
    ).status_code == 200


def test_django_settings_backups_restore_reports_and_integrity(api_client: Client):
    # Update settings
    s_resp = api_client.patch(
        "/api/settings",
        data=json.dumps({"theme": "dark", "weekStart": 0, "userName": "Alex"}),
        content_type="application/json",
    )
    assert s_resp.status_code == 200
    assert s_resp.json()["settings"]["theme"] == "dark"

    # Create backup
    bk = api_client.post("/api/backups")
    assert bk.status_code == 201
    bk_name = bk.json()["filename"]

    # Clear store then restore backup
    assert api_client.post("/api/store/clear").status_code == 200
    assert len(api_client.get("/api/store").json()["habits"]) == 0

    restored = api_client.post(
        "/api/backups/restore",
        data=json.dumps({"filename": bk_name}),
        content_type="application/json",
    )
    assert restored.status_code == 200
    assert len(restored.json()["store"]["habits"]) >= 5

    # Reject path traversal on restore
    traversal = api_client.post(
        "/api/backups/restore",
        data=json.dumps({"filename": "../settings.json"}),
        content_type="application/json",
    )
    assert traversal.status_code == 400

    # Generate CSV & JSON reports and save snapshot
    csv_resp = api_client.get("/api/reports/generate?type=habits&format=csv")
    assert csv_resp.status_code == 200
    assert "Habit,Category" in csv_resp.content.decode("utf-8")

    snap = api_client.post(
        "/api/reports",
        data=json.dumps({"type": "weekly", "format": "json"}),
        content_type="application/json",
    )
    assert snap.status_code == 201

    # Integrity audit
    audit = api_client.get("/api/integrity")
    assert audit.status_code == 200
    assert audit.json()["valid"] is True
    assert all(f["exists"] for f in audit.json()["files"])


# ---------------------------------------------------------------------------
# 4. Flask Specialized Analytics & Report Processing Service Tests
# ---------------------------------------------------------------------------
def test_flask_analytics_and_reports_service(api_client: Client):
    store = api_client.get("/api/store").json()
    client = flask_app.test_client()

    health = client.get("/health")
    assert health.status_code == 200
    assert health.get_json()["service"] == "habitforge-flask-analytics"

    analytics = client.post(
        "/analytics/compute",
        json={
            "habits": store["habits"],
            "logs": store["logs"],
            "today": "2026-06-15",
            "weekStart": 1,
            "rangeDays": 14,
        },
    )
    assert analytics.status_code == 200
    body = analytics.get_json()
    assert body["computedBy"] == "flask-analytics-service"
    assert len(body["dailySeries"]) == 14
    assert len(body["weeklySeries"]) == 8
    assert len(body["monthlySeries"]) == 6

    report = client.post(
        "/reports/build",
        json={"store": store, "type": "goals", "today": "2026-06-15"},
    )
    assert report.status_code == 200
    rep_body = report.get_json()
    assert rep_body["processedBy"] == "flask-analytics-service"
    assert "Goal,Category" in rep_body["csv"]

    # Reject invalid payload on Flask service
    bad = client.post("/analytics/compute", json={"habits": "invalid"})
    assert bad.status_code == 400
