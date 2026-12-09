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
