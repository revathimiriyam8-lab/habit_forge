"""
Complete Django REST API views for HabitForge — Habit and Goal Builder.
Zero database: every mutation validates inputs, updates HabitForgeData/*.json atomically,
and returns clean JSON responses with deterministic calculations.
"""
from __future__ import annotations

import json
import urllib.error
import urllib.request
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from django.conf import settings as django_settings
from django.http import HttpRequest, HttpResponse, JsonResponse
from django.views.decorators.csrf import csrf_exempt

from .engine import (
    build_report,
    calculate_challenge_progress,
    calculate_daily_summary,
    calculate_goal_progress,
    calculate_habit_stats,
    compute_analytics,
    create_sample_store,
    get_today_key,
)
from .auth import (
    authenticate_local_account,
    extract_bearer_token,
    get_authenticated_user,
    issue_bearer_token,
    register_local_account,
    require_authenticated,
    revoke_bearer_token,
    validate_login_input,
    validate_registration_input,
)
from .storage import generate_id, get_storage
from .validators import (
    VALID_REPORT_TYPES,
    is_valid_date_key,
    validate_challenge_payload,
    validate_goal_payload,
    validate_habit_payload,
    validate_journal_payload,
    validate_log_payload,
    validate_reminder_payload,
    validate_routine_payload,
    validate_settings_payload,
    validate_store_integrity,
    validate_timer_session_payload,
)


def _now_iso() -> str:
    return datetime.utcnow().isoformat() + "Z"


def _parse_json_body(request: HttpRequest) -> Tuple[Optional[Any], Optional[JsonResponse]]:
    if not request.body:
        return {}, None
    try:
        return json.loads(request.body.decode("utf-8")), None
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None, JsonResponse(
            {"error": "Request body must be valid UTF-8 JSON."},
            status=400,
        )


def _append_activity(store: Dict[str, Any], kind: str, title: str, detail: str) -> None:
    acts = store.setdefault("activities", [])
    acts.insert(
        0,
        {
            "id": generate_id("act"),
            "timestamp": _now_iso(),
            "type": kind,
            "title": title,
            "detail": detail,
        },
    )
    del acts[40:]


def _call_flask_service(path: str, payload: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """
    Delegate heavy analytics/report processing to the local Flask service if reachable.
    Loopback-only fixed URL from settings; never accepts user-supplied URLs.
    """
    base = str(getattr(django_settings, "FLASK_ANALYTICS_URL", "http://127.0.0.1:8002")).rstrip("/")
    url = f"{base}{path}"
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=2.0) as resp:
            if resp.status == 200:
                return json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError):
        return None
    return None


@csrf_exempt
def health_view(request: HttpRequest) -> JsonResponse:
    if request.method != "GET":
        return JsonResponse({"error": "Method not allowed"}, status=405)
    flask_ok = False
    base = str(getattr(django_settings, "FLASK_ANALYTICS_URL", "http://127.0.0.1:8002")).rstrip("/")
    try:
        with urllib.request.urlopen(f"{base}/health", timeout=0.6) as resp:
            flask_ok = resp.status == 200
    except Exception:
        flask_ok = False

    return JsonResponse(
        {
            "ok": True,
            "backend": "django",
            "database": "none (local JSON files)",
            "flaskAnalytics": "online" if flask_ok else "fallback",
        }
    )


# ---------------------------------------------------------------------------
# Local Zero-Database Authentication Views (/api/auth/*)
# ---------------------------------------------------------------------------
@csrf_exempt
def auth_status_view(request: HttpRequest) -> JsonResponse:
    if request.method != "GET":
        return JsonResponse({"error": "Method not allowed"}, status=405)
    storage = get_storage()
    user = get_authenticated_user(request, storage)
    return JsonResponse(
        {
            "hasAccounts": storage.has_accounts(),
            "authenticated": user is not None,
            "user": user,
        }
    )


@csrf_exempt
def auth_register_view(request: HttpRequest) -> JsonResponse:
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed"}, status=405)
    body, err = _parse_json_body(request)
    if err:
        return err

    cleaned, errors = validate_registration_input(body)
    if errors or cleaned is None:
        return JsonResponse({"error": errors[0], "details": errors}, status=400)

    storage = get_storage()
    user, reg_err, status_code = register_local_account(
        storage,
        name=cleaned["name"],
        email=cleaned["email"],
        password=cleaned["password"],
    )
    if reg_err or user is None:
        return JsonResponse({"error": reg_err or "Registration failed."}, status=status_code)

    # Sync workspace display name with the newly registered account
    store = storage.load_store()
    store.setdefault("settings", {})["userName"] = user["name"]
    storage.write_store(store)

    token = issue_bearer_token(user)
    return JsonResponse({"ok": True, "token": token, "user": user}, status=201)


@csrf_exempt
def auth_login_view(request: HttpRequest) -> JsonResponse:
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed"}, status=405)
    body, err = _parse_json_body(request)
    if err:
        return err

    cleaned, errors = validate_login_input(body)
    if errors or cleaned is None:
        return JsonResponse({"error": errors[0], "details": errors}, status=400)

    storage = get_storage()
    user = authenticate_local_account(storage, cleaned["email"], cleaned["password"])
    if user is None:
        return JsonResponse({"error": "Invalid email or password."}, status=401)

    token = issue_bearer_token(user)
    return JsonResponse({"ok": True, "token": token, "user": user})


@csrf_exempt
def auth_logout_view(request: HttpRequest) -> JsonResponse:
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed"}, status=405)
    token = extract_bearer_token(request)
    if token:
        revoke_bearer_token(token)
    return JsonResponse({"ok": True})


@csrf_exempt
def auth_me_view(request: HttpRequest) -> JsonResponse:
    if request.method != "GET":
        return JsonResponse({"error": "Method not allowed"}, status=405)
    user, err_resp = require_authenticated(request, get_storage())
    if err_resp is not None:
        return err_resp
    return JsonResponse({"authenticated": True, "user": user})


# ---------------------------------------------------------------------------
# Full Store Sync, Reset, Clear
# ---------------------------------------------------------------------------
@csrf_exempt
def store_view(request: HttpRequest) -> JsonResponse:
    storage = get_storage()
    if request.method == "GET":
        return JsonResponse(storage.load_store())

    if request.method == "PUT":
        data, err = _parse_json_body(request)
        if err:
            return err
        check = validate_store_integrity(data)
        if not check["valid"]:
            return JsonResponse(
                {"error": "Store failed integrity validation.", "details": check["errors"]},
                status=400,
            )
        storage.write_store(data)
        return JsonResponse({"ok": True, "savedAt": _now_iso(), "store": data})

    return JsonResponse({"error": "Method not allowed"}, status=405)


@csrf_exempt
def store_reset_view(request: HttpRequest) -> JsonResponse:
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed"}, status=405)
    storage = get_storage()
    sample = create_sample_store()
    storage.write_store(sample)
    return JsonResponse({"ok": True, "store": sample})


@csrf_exempt
def store_clear_view(request: HttpRequest) -> JsonResponse:
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed"}, status=405)
    storage = get_storage()
    store = storage.load_store()
    store.update(
        {
            "habits": [],
            "logs": [],
            "goals": [],
            "routines": [],
            "challenges": [],
            "journal": [],
            "timerSessions": [],
            "reminders": [],
            "activities": [],
        }
    )
    storage.write_store(store)
    return JsonResponse({"ok": True, "store": store})


# ---------------------------------------------------------------------------
# Module 2 & 3: Habits & Daily Habit Logs
# ---------------------------------------------------------------------------
@csrf_exempt
def habits_collection_view(request: HttpRequest) -> JsonResponse:
    storage = get_storage()
    store = storage.load_store()

    if request.method == "GET":
        return JsonResponse({"habits": store["habits"], "logs": store["logs"]})

    if request.method == "POST":
        data, err = _parse_json_body(request)
        if err:
            return err
        valid, errors = validate_habit_payload(data, partial=False)
        if not valid:
            return JsonResponse({"error": "Invalid habit input.", "details": errors}, status=400)

        now = _now_iso()
        habit = {
            "id": data.get("id") if isinstance(data.get("id"), str) and data["id"].strip() else generate_id("hab"),
            "name": data["name"].strip(),
            "description": str(data.get("description") or "").strip(),
            "category": data["category"].strip(),
            "trackingType": data["trackingType"],
            "targetValue": 1 if data["trackingType"] == "boolean" else max(1, float(data.get("targetValue") or 1)),
            "unit": "session" if data["trackingType"] == "boolean" else str(data.get("unit") or "units").strip(),
            "schedule": data["schedule"],
            "startDate": data["startDate"],
            "color": data.get("color") or "#493B54",
            "reminderTime": data.get("reminderTime") or None,
            "archived": bool(data.get("archived", False)),
            "createdAt": now,
            "updatedAt": now,
        }
        # Normalize integer targetValue when whole
        if float(habit["targetValue"]).is_integer():
            habit["targetValue"] = int(habit["targetValue"])

        store["habits"].append(habit)
        _append_activity(store, "habit", f'Created habit "{habit["name"]}"', habit["category"])
        storage.write_store(store)
        return JsonResponse({"ok": True, "habit": habit, "activities": store["activities"]}, status=201)

    return JsonResponse({"error": "Method not allowed"}, status=405)


@csrf_exempt
def habit_detail_view(request: HttpRequest, habit_id: str) -> JsonResponse:
    storage = get_storage()
    store = storage.load_store()
    idx = next((i for i, h in enumerate(store["habits"]) if h["id"] == habit_id), None)
    if idx is None:
        return JsonResponse({"error": "Habit not found."}, status=404)

    if request.method == "GET":
        habit = store["habits"][idx]
        week_start = int(store["settings"].get("weekStart", 1))
        stats = calculate_habit_stats(habit, store["logs"], get_today_key(), week_start)
        return JsonResponse({"habit": habit, "stats": stats})

    if request.method in ("PATCH", "PUT"):
        data, err = _parse_json_body(request)
        if err:
            return err
        valid, errors = validate_habit_payload(data, partial=True)
        if not valid:
            return JsonResponse({"error": "Invalid habit update.", "details": errors}, status=400)

        habit = dict(store["habits"][idx])
        for field in (
            "name",
            "description",
            "category",
            "trackingType",
            "targetValue",
            "unit",
            "schedule",
            "startDate",
            "color",
            "reminderTime",
            "archived",
        ):
            if field in data:
                habit[field] = data[field]
        habit["name"] = str(habit["name"]).strip()
        habit["updatedAt"] = _now_iso()
        store["habits"][idx] = habit
        storage.write_store(store)
        return JsonResponse({"ok": True, "habit": habit})

    if request.method == "DELETE":
        removed = store["habits"].pop(idx)
        store["logs"] = [l for l in store["logs"] if l.get("habitId") != habit_id]
        _append_activity(store, "habit", f'Deleted "{removed["name"]}"', "Removed from tracker")
        storage.write_store(store)
        return JsonResponse({"ok": True, "deletedId": habit_id, "activities": store["activities"]})

    return JsonResponse({"error": "Method not allowed"}, status=405)


@csrf_exempt
def habit_archive_view(request: HttpRequest, habit_id: str) -> JsonResponse:
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed"}, status=405)
    storage = get_storage()
    store = storage.load_store()
    idx = next((i for i, h in enumerate(store["habits"]) if h["id"] == habit_id), None)
    if idx is None:
        return JsonResponse({"error": "Habit not found."}, status=404)

    habit = dict(store["habits"][idx])
    habit["archived"] = not bool(habit.get("archived", False))
    habit["updatedAt"] = _now_iso()
    store["habits"][idx] = habit
    verb = "Archived" if habit["archived"] else "Restored"
    _append_activity(store, "habit", f'{verb} "{habit["name"]}"', habit["category"])
    storage.write_store(store)
    return JsonResponse({"ok": True, "habit": habit, "activities": store["activities"]})


@csrf_exempt
def habit_log_upsert_view(request: HttpRequest, habit_id: str) -> JsonResponse:
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed"}, status=405)

    storage = get_storage()
    store = storage.load_store()
    habit = next((h for h in store["habits"] if h["id"] == habit_id), None)
    if habit is None:
        return JsonResponse({"error": "Habit not found."}, status=404)

    data, err = _parse_json_body(request)
    if err:
        return err
    valid, errors = validate_log_payload(data)
    if not valid:
        return JsonResponse({"error": "Invalid log payload.", "details": errors}, status=400)

    date_key = data["date"]
    existing_idx = next(
        (i for i, l in enumerate(store["logs"]) if l.get("habitId") == habit_id and l.get("date") == date_key),
