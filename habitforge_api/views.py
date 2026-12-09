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
        None,
    )
    existing = store["logs"][existing_idx] if existing_idx is not None else None

    target_val = max(float(habit.get("targetValue") or 1), 0.0001)
    if "value" in data and data["value"] is not None:
        next_val = max(0.0, float(data["value"]))
    elif existing is not None:
        next_val = float(existing.get("value") or 0)
    else:
        next_val = target_val if data.get("completed") else 0.0

    if float(next_val).is_integer():
        next_val_clean: Any = int(next_val)
    else:
        next_val_clean = round(next_val, 2)

    if "completed" in data and data["completed"] is not None:
        next_completed = bool(data["completed"])
    elif habit.get("trackingType") == "boolean":
        next_completed = next_val > 0
    else:
        next_completed = next_val >= target_val

    next_note = data["note"] if "note" in data and data["note"] is not None else (existing.get("note", "") if existing else "")

    log_record = {
        "id": existing["id"] if existing else generate_id("log"),
        "habitId": habit_id,
        "date": date_key,
        "completed": next_completed,
        "value": next_val_clean,
        "note": next_note,
        "updatedAt": _now_iso(),
    }

    if existing_idx is not None:
        store["logs"][existing_idx] = log_record
    else:
        store["logs"].append(log_record)

    prev_done = bool(existing.get("completed")) if existing else False
    if "completed" in data and next_completed != prev_done:
        detail = (
            f"Date: {date_key}"
            if habit.get("trackingType") == "boolean"
            else f"{next_val_clean}/{habit.get('targetValue')} {habit.get('unit')} · {date_key}"
        )
        _append_activity(
            store,
            "habit",
            f"{'Completed' if next_completed else 'Undid'} {habit['name']}",
            detail,
        )

    storage.write_store(store)
    daily_summary = calculate_daily_summary(store["habits"], store["logs"], date_key)
    return JsonResponse(
        {
            "ok": True,
            "log": log_record,
            "dailySummary": daily_summary,
            "activities": store["activities"],
        }
    )


# ---------------------------------------------------------------------------
# Module 4 & 5: Calendar & Streaks
# ---------------------------------------------------------------------------
@csrf_exempt
def streaks_view(request: HttpRequest) -> JsonResponse:
    if request.method != "GET":
        return JsonResponse({"error": "Method not allowed"}, status=405)
    storage = get_storage()
    store = storage.load_store()
    today = request.GET.get("today") or get_today_key()
    if not is_valid_date_key(today):
        return JsonResponse({"error": "Invalid today query parameter (YYYY-MM-DD)."}, status=400)
    week_start = int(store["settings"].get("weekStart", 1))
    active = [h for h in store["habits"] if not h.get("archived")]
    stats = [
        {"habit": h, "stats": calculate_habit_stats(h, store["logs"], today, week_start)}
        for h in active
    ]
    return JsonResponse({"today": today, "streaks": stats})


# ---------------------------------------------------------------------------
# Module 6 & 7: Goals & Breakdown Studio
# ---------------------------------------------------------------------------
@csrf_exempt
def goals_collection_view(request: HttpRequest) -> JsonResponse:
    storage = get_storage()
    store = storage.load_store()

    if request.method == "GET":
        today = get_today_key()
        enriched = [
            {**g, "progress": calculate_goal_progress(g, today)} for g in store["goals"]
        ]
        return JsonResponse({"goals": enriched})

    if request.method == "POST":
        data, err = _parse_json_body(request)
        if err:
            return err
        valid, errors = validate_goal_payload(data, partial=False)
        if not valid:
            return JsonResponse({"error": "Invalid goal payload.", "details": errors}, status=400)

        now = _now_iso()
        goal = {
            "id": data.get("id") if isinstance(data.get("id"), str) and data["id"].strip() else generate_id("goal"),
            "title": data["title"].strip(),
            "description": str(data.get("description") or "").strip(),
            "category": str(data.get("category") or "Personal growth").strip(),
            "priority": data.get("priority") or "medium",
            "status": data.get("status") or "active",
            "startDate": data.get("startDate") or get_today_key(),
            "deadline": data["deadline"],
            "measurementMode": data.get("measurementMode") or "milestones",
            "currentValue": float(data.get("currentValue") or 0),
            "targetValue": max(1, float(data.get("targetValue") or 100)),
            "unit": str(data.get("unit") or "units").strip(),
            "milestones": data.get("milestones") or [],
            "linkedHabitIds": data.get("linkedHabitIds") or [],
            "createdAt": now,
            "updatedAt": now,
        }
        store["goals"].insert(0, goal)
        _append_activity(store, "goal", f'Created goal "{goal["title"]}"', f'Due {goal["deadline"]}')
        storage.write_store(store)
        return JsonResponse(
            {
                "ok": True,
                "goal": goal,
                "progress": calculate_goal_progress(goal),
                "activities": store["activities"],
            },
            status=201,
        )

    return JsonResponse({"error": "Method not allowed"}, status=405)


@csrf_exempt
def goal_detail_view(request: HttpRequest, goal_id: str) -> JsonResponse:
    storage = get_storage()
    store = storage.load_store()
    idx = next((i for i, g in enumerate(store["goals"]) if g["id"] == goal_id), None)
    if idx is None:
        return JsonResponse({"error": "Goal not found."}, status=404)

    if request.method == "GET":
        goal = store["goals"][idx]
        return JsonResponse({"goal": goal, "progress": calculate_goal_progress(goal)})

    if request.method in ("PATCH", "PUT"):
        data, err = _parse_json_body(request)
        if err:
            return err
        valid, errors = validate_goal_payload(data, partial=True)
        if not valid:
            return JsonResponse({"error": "Invalid goal update.", "details": errors}, status=400)

        existing = store["goals"][idx]
        goal = dict(existing)
        for field in (
            "title",
            "description",
            "category",
            "priority",
            "status",
            "deadline",
            "startDate",
            "measurementMode",
            "currentValue",
            "targetValue",
            "unit",
            "milestones",
            "linkedHabitIds",
        ):
            if field in data:
                goal[field] = data[field]
        goal["updatedAt"] = _now_iso()
        store["goals"][idx] = goal

        if existing.get("status") != "completed" and goal.get("status") == "completed":
            _append_activity(store, "goal", f'Achieved goal "{goal["title"]}"', goal["category"])

        storage.write_store(store)
        return JsonResponse(
            {
                "ok": True,
                "goal": goal,
                "progress": calculate_goal_progress(goal),
                "activities": store["activities"],
            }
        )

    if request.method == "DELETE":
        store["goals"].pop(idx)
        storage.write_store(store)
        return JsonResponse({"ok": True, "deletedId": goal_id})

    return JsonResponse({"error": "Method not allowed"}, status=405)


# ---------------------------------------------------------------------------
# Module 8: Routines
# ---------------------------------------------------------------------------
@csrf_exempt
def routines_collection_view(request: HttpRequest) -> JsonResponse:
    storage = get_storage()
    store = storage.load_store()

    if request.method == "GET":
        return JsonResponse({"routines": store["routines"]})

    if request.method == "POST":
        data, err = _parse_json_body(request)
        if err:
            return err
        valid, errors = validate_routine_payload(data, partial=False)
        if not valid:
            return JsonResponse({"error": "Invalid routine payload.", "details": errors}, status=400)

        routine = {
            "id": data.get("id") if isinstance(data.get("id"), str) and data["id"].strip() else generate_id("rt"),
            "name": data["name"].strip(),
            "kind": data.get("kind") or "custom",
            "description": str(data.get("description") or "").strip(),
            "daysOfWeek": data.get("daysOfWeek") or [0, 1, 2, 3, 4, 5, 6],
            "steps": data.get("steps") or [],
            "completions": {},
            "createdAt": _now_iso(),
        }
        store["routines"].append(routine)
        _append_activity(
            store, "routine", f'Created routine "{routine["name"]}"', f'{len(routine["steps"])} steps'
        )
        storage.write_store(store)
        return JsonResponse({"ok": True, "routine": routine, "activities": store["activities"]}, status=201)

    return JsonResponse({"error": "Method not allowed"}, status=405)


@csrf_exempt
def routine_detail_view(request: HttpRequest, routine_id: str) -> JsonResponse:
    storage = get_storage()
    store = storage.load_store()
    idx = next((i for i, r in enumerate(store["routines"]) if r["id"] == routine_id), None)
    if idx is None:
        return JsonResponse({"error": "Routine not found."}, status=404)

    if request.method in ("PATCH", "PUT"):
        data, err = _parse_json_body(request)
        if err:
            return err
        valid, errors = validate_routine_payload(data, partial=True)
        if not valid:
            return JsonResponse({"error": "Invalid routine update.", "details": errors}, status=400)

        rt = dict(store["routines"][idx])
        for field in ("name", "kind", "description", "daysOfWeek", "steps", "completions"):
            if field in data:
                rt[field] = data[field]
        store["routines"][idx] = rt
        storage.write_store(store)
        return JsonResponse({"ok": True, "routine": rt})

    if request.method == "DELETE":
        store["routines"].pop(idx)
        storage.write_store(store)
        return JsonResponse({"ok": True, "deletedId": routine_id})

    return JsonResponse({"error": "Method not allowed"}, status=405)


@csrf_exempt
def routine_toggle_step_view(request: HttpRequest, routine_id: str) -> JsonResponse:
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed"}, status=405)
    storage = get_storage()
    store = storage.load_store()
    idx = next((i for i, r in enumerate(store["routines"]) if r["id"] == routine_id), None)
    if idx is None:
        return JsonResponse({"error": "Routine not found."}, status=404)

    data, err = _parse_json_body(request)
    if err:
        return err
    step_id = data.get("stepId")
    date_key = data.get("date")
    if not isinstance(step_id, str) or not step_id or not is_valid_date_key(date_key):
        return JsonResponse({"error": "stepId and valid YYYY-MM-DD date are required."}, status=400)

    rt = dict(store["routines"][idx])
    completions = dict(rt.get("completions") or {})
    done_list = list(completions.get(date_key) or [])
    adding = step_id not in done_list
    if adding:
        done_list.append(step_id)
    else:
        done_list = [s for s in done_list if s != step_id]
    completions[date_key] = done_list
    rt["completions"] = completions
    store["routines"][idx] = rt

    # Sync linked boolean habit when step is checked
    step = next((s for s in rt.get("steps") or [] if s.get("id") == step_id), None)
    if adding and step and step.get("habitId"):
        linked = next((h for h in store["habits"] if h["id"] == step["habitId"]), None)
        if linked and linked.get("trackingType") == "boolean":
            l_idx = next(
                (i for i, l in enumerate(store["logs"]) if l["habitId"] == linked["id"] and l["date"] == date_key),
                None,
            )
            entry = {
                "id": store["logs"][l_idx]["id"] if l_idx is not None else generate_id("log"),
                "habitId": linked["id"],
                "date": date_key,
                "completed": True,
                "value": 1,
                "note": store["logs"][l_idx].get("note", "") if l_idx is not None else f"Completed via {rt['name']}",
                "updatedAt": _now_iso(),
            }
            if l_idx is not None:
                store["logs"][l_idx] = entry
            else:
                store["logs"].append(entry)

    storage.write_store(store)
    return JsonResponse({"ok": True, "routine": rt, "logs": store["logs"]})


# ---------------------------------------------------------------------------
# Module 11: Challenges
# ---------------------------------------------------------------------------
@csrf_exempt
def challenges_collection_view(request: HttpRequest) -> JsonResponse:
    storage = get_storage()
    store = storage.load_store()

    if request.method == "GET":
        enriched = [
            {**c, "progress": calculate_challenge_progress(c)} for c in store["challenges"]
        ]
        return JsonResponse({"challenges": enriched})

    if request.method == "POST":
        data, err = _parse_json_body(request)
        if err:
            return err
        valid, errors = validate_challenge_payload(data, partial=False)
        if not valid:
            return JsonResponse({"error": "Invalid challenge payload.", "details": errors}, status=400)

        ch = {
            "id": data.get("id") if isinstance(data.get("id"), str) and data["id"].strip() else generate_id("ch"),
            "title": data["title"].strip(),
            "description": str(data.get("description") or "").strip(),
            "category": str(data.get("category") or "Personal growth").strip(),
            "durationDays": int(data["durationDays"]),
            "startDate": data["startDate"],
            "dailyRequirement": str(data.get("dailyRequirement") or "Complete daily commitment").strip(),
            "completedDates": [],
            "archived": False,
            "createdAt": _now_iso(),
        }
        store["challenges"].insert(0, ch)
        _append_activity(
            store, "challenge", f'Started "{ch["title"]}"', f'{ch["durationDays"]}-day challenge'
        )
        storage.write_store(store)
        return JsonResponse(
            {
                "ok": True,
                "challenge": ch,
                "progress": calculate_challenge_progress(ch),
                "activities": store["activities"],
            },
            status=201,
        )

    return JsonResponse({"error": "Method not allowed"}, status=405)


@csrf_exempt
def challenge_detail_view(request: HttpRequest, challenge_id: str) -> JsonResponse:
    storage = get_storage()
    store = storage.load_store()
    idx = next((i for i, c in enumerate(store["challenges"]) if c["id"] == challenge_id), None)
    if idx is None:
        return JsonResponse({"error": "Challenge not found."}, status=404)

    if request.method in ("PATCH", "PUT"):
        data, err = _parse_json_body(request)
        if err:
            return err
        valid, errors = validate_challenge_payload(data, partial=True)
        if not valid:
            return JsonResponse({"error": "Invalid challenge update.", "details": errors}, status=400)
        ch = dict(store["challenges"][idx])
        for field in ("title", "description", "category", "durationDays", "startDate", "dailyRequirement", "archived"):
            if field in data:
                ch[field] = data[field]
        store["challenges"][idx] = ch
        storage.write_store(store)
        return JsonResponse({"ok": True, "challenge": ch})

    if request.method == "DELETE":
        store["challenges"].pop(idx)
        storage.write_store(store)
        return JsonResponse({"ok": True, "deletedId": challenge_id})

    return JsonResponse({"error": "Method not allowed"}, status=405)


@csrf_exempt
def challenge_toggle_date_view(request: HttpRequest, challenge_id: str) -> JsonResponse:
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed"}, status=405)
    storage = get_storage()
    store = storage.load_store()
    idx = next((i for i, c in enumerate(store["challenges"]) if c["id"] == challenge_id), None)
    if idx is None:
        return JsonResponse({"error": "Challenge not found."}, status=404)

    data, err = _parse_json_body(request)
    if err:
        return err
    date_key = data.get("date")
    if not is_valid_date_key(date_key):
        return JsonResponse({"error": "Valid YYYY-MM-DD date is required."}, status=400)

    ch = dict(store["challenges"][idx])
    dates = set(ch.get("completedDates") or [])
    adding = date_key not in dates
    if adding:
        dates.add(date_key)
        _append_activity(store, "challenge", f'Checked into "{ch["title"]}"', f"Day logged: {date_key}")
    else:
        dates.discard(date_key)
    ch["completedDates"] = sorted(dates)
    store["challenges"][idx] = ch
    storage.write_store(store)
    return JsonResponse(
        {
            "ok": True,
            "challenge": ch,
            "progress": calculate_challenge_progress(ch),
            "activities": store["activities"],
        }
    )


# ---------------------------------------------------------------------------
# Module 12: Journal & Reflection
# ---------------------------------------------------------------------------
@csrf_exempt
def journal_collection_view(request: HttpRequest) -> JsonResponse:
    storage = get_storage()
    store = storage.load_store()

    if request.method == "GET":
        q = (request.GET.get("q") or "").strip().lower()
        mood = (request.GET.get("mood") or "").strip().lower()
        entries = list(store["journal"])
        if mood and mood != "all":
            entries = [e for e in entries if e.get("mood") == mood]
        if q:
            entries = [
                e
                for e in entries
                if q in (e.get("title") or "").lower()
                or q in (e.get("content") or "").lower()
                or q in (e.get("habitReflection") or "").lower()
                or q in (e.get("goalReflection") or "").lower()
                or any(q in str(t).lower() for t in (e.get("tags") or []))
            ]
        return JsonResponse({"journal": entries})

    if request.method == "POST":
        data, err = _parse_json_body(request)
        if err:
            return err
        valid, errors = validate_journal_payload(data, partial=False)
        if not valid:
            return JsonResponse({"error": "Invalid journal entry.", "details": errors}, status=400)

        now = _now_iso()
        entry = {
            "id": data.get("id") if isinstance(data.get("id"), str) and data["id"].strip() else generate_id("jr"),
            "date": data["date"],
            "title": str(data.get("title") or f'Reflection · {data["date"]}').strip(),
            "content": str(data.get("content") or "").strip(),
            "mood": data.get("mood") or "calm",
            "habitReflection": str(data.get("habitReflection") or "").strip(),
            "goalReflection": str(data.get("goalReflection") or "").strip(),
            "observations": str(data.get("observations") or "").strip(),
            "tags": [str(t).strip() for t in (data.get("tags") or []) if str(t).strip()],
            "linkedHabitIds": data.get("linkedHabitIds") or [],
            "linkedGoalIds": data.get("linkedGoalIds") or [],
            "createdAt": now,
            "updatedAt": now,
        }
        store["journal"].insert(0, entry)
        _append_activity(store, "journal", f'Logged reflection "{entry["title"]}"', f'{entry["date"]} · {entry["mood"]}')
        storage.write_store(store)
        return JsonResponse({"ok": True, "entry": entry, "activities": store["activities"]}, status=201)

    return JsonResponse({"error": "Method not allowed"}, status=405)


@csrf_exempt
def journal_detail_view(request: HttpRequest, entry_id: str) -> JsonResponse:
    storage = get_storage()
    store = storage.load_store()
    idx = next((i for i, j in enumerate(store["journal"]) if j["id"] == entry_id), None)
    if idx is None:
        return JsonResponse({"error": "Journal entry not found."}, status=404)

    if request.method in ("PATCH", "PUT"):
        data, err = _parse_json_body(request)
        if err:
            return err
        valid, errors = validate_journal_payload(data, partial=True)
        if not valid:
            return JsonResponse({"error": "Invalid journal update.", "details": errors}, status=400)
        entry = dict(store["journal"][idx])
        for field in (
            "date",
            "title",
            "content",
            "mood",
            "habitReflection",
            "goalReflection",
            "observations",
            "tags",
            "linkedHabitIds",
            "linkedGoalIds",
        ):
            if field in data:
                entry[field] = data[field]
        entry["updatedAt"] = _now_iso()
        store["journal"][idx] = entry
        storage.write_store(store)
        return JsonResponse({"ok": True, "entry": entry})

    if request.method == "DELETE":
        store["journal"].pop(idx)
        storage.write_store(store)
        return JsonResponse({"ok": True, "deletedId": entry_id})

    return JsonResponse({"error": "Method not allowed"}, status=405)


# ---------------------------------------------------------------------------
# Module 10: Productivity Timer Sessions
# ---------------------------------------------------------------------------
@csrf_exempt
def timer_sessions_view(request: HttpRequest) -> JsonResponse:
    storage = get_storage()
    store = storage.load_store()

    if request.method == "GET":
        return JsonResponse({"timerSessions": store["timerSessions"]})

    if request.method == "POST":
        data, err = _parse_json_body(request)
        if err:
            return err
        valid, errors = validate_timer_session_payload(data)
        if not valid:
            return JsonResponse({"error": "Invalid timer session.", "details": errors}, status=400)

        now = _now_iso()
        session = {
            "id": data.get("id") if isinstance(data.get("id"), str) and data["id"].strip() else generate_id("ts"),
            "mode": data["mode"],
            "label": str(data.get("label") or "Focus Session").strip(),
            "durationSeconds": int(data["durationSeconds"]),
            "completedSeconds": int(data["completedSeconds"]),
            "completed": bool(data.get("completed", True)),
            "habitId": data.get("habitId") or None,
            "goalId": data.get("goalId") or None,
            "startedAt": data.get("startedAt") or now,
            "endedAt": data.get("endedAt") or now,
            "date": data["date"],
        }
        store["timerSessions"].insert(0, session)
        mins = round(session["completedSeconds"] / 60)
        _append_activity(
            store,
            "timer",
            f"Completed {mins}m {session['mode'].replace('_', ' ')}",
            session["label"],
        )
        storage.write_store(store)
        return JsonResponse({"ok": True, "session": session, "activities": store["activities"]}, status=201)

    return JsonResponse({"error": "Method not allowed"}, status=405)


@csrf_exempt
def timer_session_detail_view(request: HttpRequest, session_id: str) -> JsonResponse:
    if request.method != "DELETE":
        return JsonResponse({"error": "Method not allowed"}, status=405)
    storage = get_storage()
    store = storage.load_store()
    before = len(store["timerSessions"])
    store["timerSessions"] = [s for s in store["timerSessions"] if s["id"] != session_id]
    if len(store["timerSessions"]) == before:
        return JsonResponse({"error": "Timer session not found."}, status=404)
    storage.write_store(store)
    return JsonResponse({"ok": True, "deletedId": session_id})


# ---------------------------------------------------------------------------
# Module 13: Reminders
# ---------------------------------------------------------------------------
@csrf_exempt
def reminders_collection_view(request: HttpRequest) -> JsonResponse:
    storage = get_storage()
    store = storage.load_store()

    if request.method == "GET":
        return JsonResponse({"reminders": store["reminders"]})

    if request.method == "POST":
        data, err = _parse_json_body(request)
        if err:
            return err
        valid, errors = validate_reminder_payload(data, partial=False)
        if not valid:
            return JsonResponse({"error": "Invalid reminder payload.", "details": errors}, status=400)

        rem = {
            "id": data.get("id") if isinstance(data.get("id"), str) and data["id"].strip() else generate_id("rem"),
            "title": data["title"].strip(),
            "time": data["time"],
            "daysOfWeek": data.get("daysOfWeek") or [0, 1, 2, 3, 4, 5, 6],
            "habitId": data.get("habitId") or None,
            "enabled": bool(data.get("enabled", True)),
            "sound": bool(data.get("sound", True)),
            "notes": str(data.get("notes") or "").strip() or None,
        }
        store["reminders"].append(rem)
        storage.write_store(store)
        return JsonResponse({"ok": True, "reminder": rem}, status=201)

    return JsonResponse({"error": "Method not allowed"}, status=405)


@csrf_exempt
def reminder_detail_view(request: HttpRequest, reminder_id: str) -> JsonResponse:
    storage = get_storage()
    store = storage.load_store()
    idx = next((i for i, r in enumerate(store["reminders"]) if r["id"] == reminder_id), None)
    if idx is None:
        return JsonResponse({"error": "Reminder not found."}, status=404)

    if request.method in ("PATCH", "PUT"):
        data, err = _parse_json_body(request)
        if err:
            return err
        valid, errors = validate_reminder_payload(data, partial=True)
        if not valid:
            return JsonResponse({"error": "Invalid reminder update.", "details": errors}, status=400)
        rem = dict(store["reminders"][idx])
        for field in ("title", "time", "daysOfWeek", "habitId", "enabled", "sound", "notes", "lastTriggeredDate"):
            if field in data:
                rem[field] = data[field]
        store["reminders"][idx] = rem
        storage.write_store(store)
        return JsonResponse({"ok": True, "reminder": rem})

    if request.method == "DELETE":
        store["reminders"].pop(idx)
        storage.write_store(store)
        return JsonResponse({"ok": True, "deletedId": reminder_id})

    return JsonResponse({"error": "Method not allowed"}, status=405)


# ---------------------------------------------------------------------------
# Module 9 & 14: Analytics & Reports (delegated to Flask service with fallback)
# ---------------------------------------------------------------------------
@csrf_exempt
def analytics_view(request: HttpRequest) -> JsonResponse:
    if request.method != "GET":
        return JsonResponse({"error": "Method not allowed"}, status=405)

    storage = get_storage()
    store = storage.load_store()
    today = request.GET.get("today") or get_today_key()
    if not is_valid_date_key(today):
        return JsonResponse({"error": "Invalid today query parameter."}, status=400)

    try:
        range_days = max(7, min(365, int(request.GET.get("days", "30"))))
    except ValueError:
        return JsonResponse({"error": "days must be an integer between 7 and 365."}, status=400)

    week_start = int(store["settings"].get("weekStart", 1))
    payload = {
        "habits": store["habits"],
        "logs": store["logs"],
        "today": today,
        "weekStart": week_start,
        "rangeDays": range_days,
    }

    flask_result = _call_flask_service("/analytics/compute", payload)
    if flask_result is not None:
        return JsonResponse(flask_result)

    fallback = compute_analytics(store["habits"], store["logs"], today, week_start, range_days)
    return JsonResponse(fallback)


@csrf_exempt
def reports_collection_view(request: HttpRequest) -> JsonResponse:
    storage = get_storage()
    if request.method == "GET":
        return JsonResponse({"reports": storage.list_reports()})

    if request.method == "POST":
        data, err = _parse_json_body(request)
        if err:
            return err
        rtype = str(data.get("type") or "weekly")
        fmt = "csv" if data.get("format") == "csv" else "json"
        if rtype not in VALID_REPORT_TYPES:
            return JsonResponse({"error": "Invalid report type."}, status=400)

        content = data.get("content")
        if content is None:
            store = storage.load_store()
            built = _call_flask_service("/reports/build", {"store": store, "type": rtype})
            if built is None:
                built = build_report(store, rtype)
            content = built["csv"] if fmt == "csv" else built["json"]

        filename, reports = storage.save_report(rtype, fmt, content)
        return JsonResponse({"ok": True, "filename": filename, "reports": reports}, status=201)

    return JsonResponse({"error": "Method not allowed"}, status=405)


@csrf_exempt
def report_generate_view(request: HttpRequest) -> HttpResponse:
    if request.method != "GET":
        return JsonResponse({"error": "Method not allowed"}, status=405)
    rtype = request.GET.get("type", "weekly")
    fmt = request.GET.get("format", "json")
    if rtype not in VALID_REPORT_TYPES:
        return JsonResponse({"error": "Invalid report type."}, status=400)
    if fmt not in ("json", "csv"):
        return JsonResponse({"error": "format must be json or csv."}, status=400)

    storage = get_storage()
    store = storage.load_store()
    built = _call_flask_service("/reports/build", {"store": store, "type": rtype})
    if built is None:
        built = build_report(store, rtype)

    if fmt == "csv":
        resp = HttpResponse(built["csv"], content_type="text/csv; charset=utf-8")
        resp["Content-Disposition"] = f'attachment; filename="habitforge_{rtype}_{get_today_key()}.csv"'
        return resp
    return JsonResponse(built)


# ---------------------------------------------------------------------------
# Module 15: Settings, Backups, Restore & Integrity Audit
# ---------------------------------------------------------------------------
@csrf_exempt
def settings_view(request: HttpRequest) -> JsonResponse:
    storage = get_storage()
    store = storage.load_store()

    if request.method == "GET":
        return JsonResponse({"settings": store["settings"]})

    if request.method in ("PATCH", "PUT"):
        data, err = _parse_json_body(request)
        if err:
            return err
        valid, errors = validate_settings_payload(data)
        if not valid:
            return JsonResponse({"error": "Invalid settings update.", "details": errors}, status=400)

        merged = dict(store["settings"])
        for k, v in data.items():
            if k == "dashboardWidgets" and isinstance(v, dict):
                merged["dashboardWidgets"] = {**(merged.get("dashboardWidgets") or {}), **v}
            else:
                merged[k] = v
        store["settings"] = merged
        storage.write_store(store)
        return JsonResponse({"ok": True, "settings": merged})

    return JsonResponse({"error": "Method not allowed"}, status=405)


@csrf_exempt
def backups_collection_view(request: HttpRequest) -> JsonResponse:
    storage = get_storage()
    if request.method == "GET":
        return JsonResponse({"backups": storage.list_backups()})
    if request.method == "POST":
        filename, backups = storage.create_backup()
        return JsonResponse({"ok": True, "filename": filename, "backups": backups}, status=201)
    return JsonResponse({"error": "Method not allowed"}, status=405)


@csrf_exempt
def backup_restore_view(request: HttpRequest) -> JsonResponse:
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed"}, status=405)
    data, err = _parse_json_body(request)
    if err:
        return err
    filename = str(data.get("filename") or "")
    storage = get_storage()
    restored, error_msg = storage.restore_backup(filename)
    if error_msg or restored is None:
        status = 404 if error_msg == "Backup file not found." else 400
        return JsonResponse({"error": error_msg or "Failed to restore backup."}, status=status)
    return JsonResponse({"ok": True, "store": restored})


@csrf_exempt
def integrity_view(request: HttpRequest) -> JsonResponse:
    if request.method != "GET":
        return JsonResponse({"error": "Method not allowed"}, status=405)
    storage = get_storage()
    return JsonResponse(storage.integrity_audit())
