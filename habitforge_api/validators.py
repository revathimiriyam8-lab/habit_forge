"""
Strict input validation for all HabitForge entities and local file paths.
Prevents malformed records, out-of-range values, invalid calendar dates, and path traversal.
"""
from __future__ import annotations

import os
import re
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
TIME_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")
SAFE_FILENAME_RE = re.compile(r"^[a-zA-Z0-9._-]{1,120}$")

VALID_TRACKING_TYPES = {"boolean", "quantity", "duration", "numeric"}
VALID_FREQUENCY_TYPES = {
    "daily",
    "weekdays",
    "weekends",
    "specific_days",
    "times_per_week",
    "monthly_days",
}
VALID_GOAL_PRIORITIES = {"low", "medium", "high"}
VALID_GOAL_STATUSES = {"active", "completed", "archived"}
VALID_GOAL_MODES = {"milestones", "target"}
VALID_SUBTASK_KINDS = {"task", "daily_action", "weekly_target", "checkpoint"}
VALID_ROUTINE_KINDS = {"morning", "evening", "study", "fitness", "work", "custom"}
VALID_MOODS = {"energized", "calm", "focused", "neutral", "tired", "stressed"}
VALID_TIMER_MODES = {"focus", "pomodoro", "short_break", "long_break", "custom"}
VALID_DATE_FORMATS = {"MMM d, yyyy", "yyyy-MM-dd", "dd/MM/yyyy", "MM/dd/yyyy"}
VALID_REPORT_TYPES = {"weekly", "monthly", "habits", "goals"}


def is_valid_date_key(val: Any) -> bool:
    if not isinstance(val, str) or not DATE_RE.match(val):
        return False
    try:
        datetime.strptime(val, "%Y-%m-%d")
        return True
    except ValueError:
        return False


def is_valid_time_str(val: Any) -> bool:
    return isinstance(val, str) and bool(TIME_RE.match(val))


def resolve_confined_file(base_dir: Path, filename: str) -> Optional[Path]:
    """
    Validate filename and guarantee the resolved path stays strictly inside base_dir
    using realpath + os.sep boundary check.
    """
    if not isinstance(filename, str) or not SAFE_FILENAME_RE.match(filename) or ".." in filename:
        return None
    base_real = os.path.realpath(str(base_dir))
    candidate_real = os.path.realpath(os.path.join(base_real, filename))
    if not candidate_real.startswith(base_real + os.sep):
        return None
    return Path(candidate_real)


def validate_habit_payload(data: Any, partial: bool = False) -> Tuple[bool, List[str]]:
    errors: List[str] = []
    if not isinstance(data, dict):
        return False, ["Habit payload must be a JSON object."]

    if not partial or "name" in data:
        name = data.get("name")
        if not isinstance(name, str) or not name.strip() or len(name.strip()) > 120:
            errors.append("Habit name must be a non-empty string up to 120 characters.")

    if "description" in data and data["description"] is not None:
        if not isinstance(data["description"], str) or len(data["description"]) > 600:
            errors.append("Description must be a string up to 600 characters.")

    if not partial or "category" in data:
        cat = data.get("category")
        if not isinstance(cat, str) or not cat.strip() or len(cat.strip()) > 60:
            errors.append("Category must be a non-empty string up to 60 characters.")

    if not partial or "trackingType" in data:
        tt = data.get("trackingType")
        if tt not in VALID_TRACKING_TYPES:
            errors.append(f"trackingType must be one of {sorted(VALID_TRACKING_TYPES)}.")

    if "targetValue" in data:
        tv = data["targetValue"]
        if isinstance(tv, bool) or not isinstance(tv, (int, float)) or tv <= 0 or tv > 1_000_000:
            errors.append("targetValue must be a positive number <= 1,000,000.")

    if "unit" in data and data["unit"] is not None:
        if not isinstance(data["unit"], str) or len(data["unit"]) > 40:
            errors.append("unit must be a string up to 40 characters.")

    if not partial or "startDate" in data:
        if not is_valid_date_key(data.get("startDate")):
            errors.append("startDate must be a valid calendar date (YYYY-MM-DD).")

    if "reminderTime" in data and data["reminderTime"] not in (None, ""):
        if not is_valid_time_str(data["reminderTime"]):
            errors.append("reminderTime must be in HH:mm 24-hour format.")

    if "color" in data and data["color"] is not None:
        if not isinstance(data["color"], str) or not HEX_COLOR_RE.match(data["color"]):
            errors.append("color must be a valid 6-digit hex color (e.g., #493B54).")

    if not partial or "schedule" in data:
        sched = data.get("schedule")
        if not isinstance(sched, dict) or sched.get("type") not in VALID_FREQUENCY_TYPES:
            errors.append(f"schedule.type must be one of {sorted(VALID_FREQUENCY_TYPES)}.")
        else:
            stype = sched["type"]
            if stype == "specific_days":
                days = sched.get("daysOfWeek")
                if (
                    not isinstance(days, list)
                    or not days
                    or not all(isinstance(d, int) and not isinstance(d, bool) and 0 <= d <= 6 for d in days)
                ):
                    errors.append("specific_days schedule requires daysOfWeek integers in 0..6.")
            elif stype == "times_per_week":
                tpw = sched.get("timesPerWeek")
                if isinstance(tpw, bool) or not isinstance(tpw, int) or not (1 <= tpw <= 7):
                    errors.append("times_per_week schedule requires timesPerWeek integer in 1..7.")
            elif stype == "monthly_days":
                md = sched.get("daysOfMonth")
                if (
                    not isinstance(md, list)
                    or not md
                    or not all(isinstance(d, int) and not isinstance(d, bool) and 1 <= d <= 31 for d in md)
                ):
                    errors.append("monthly_days schedule requires daysOfMonth integers in 1..31.")

    return len(errors) == 0, errors


def validate_log_payload(data: Any) -> Tuple[bool, List[str]]:
    errors: List[str] = []
    if not isinstance(data, dict):
        return False, ["Log payload must be a JSON object."]
    if not is_valid_date_key(data.get("date")):
        errors.append("date must be a valid YYYY-MM-DD calendar date.")
    if "value" in data and data["value"] is not None:
        v = data["value"]
        if isinstance(v, bool) or not isinstance(v, (int, float)) or v < 0 or v > 10_000_000:
            errors.append("value must be a non-negative number.")
    if "completed" in data and data["completed"] is not None:
        if not isinstance(data["completed"], bool):
            errors.append("completed must be a boolean.")
    if "note" in data and data["note"] is not None:
        if not isinstance(data["note"], str) or len(data["note"]) > 500:
            errors.append("note must be a string up to 500 characters.")
    return len(errors) == 0, errors


def validate_goal_payload(data: Any, partial: bool = False) -> Tuple[bool, List[str]]:
    errors: List[str] = []
    if not isinstance(data, dict):
        return False, ["Goal payload must be a JSON object."]

    if not partial or "title" in data:
        title = data.get("title")
        if not isinstance(title, str) or not title.strip() or len(title.strip()) > 140:
            errors.append("Goal title must be a non-empty string up to 140 characters.")

    if "priority" in data and data["priority"] not in VALID_GOAL_PRIORITIES:
        errors.append(f"priority must be one of {sorted(VALID_GOAL_PRIORITIES)}.")

    if "status" in data and data["status"] not in VALID_GOAL_STATUSES:
        errors.append(f"status must be one of {sorted(VALID_GOAL_STATUSES)}.")

    if "measurementMode" in data and data["measurementMode"] not in VALID_GOAL_MODES:
        errors.append(f"measurementMode must be one of {sorted(VALID_GOAL_MODES)}.")

    if not partial or "deadline" in data:
        if not is_valid_date_key(data.get("deadline")):
            errors.append("deadline must be a valid YYYY-MM-DD date.")

    if "startDate" in data and data["startDate"] is not None:
        if not is_valid_date_key(data["startDate"]):
            errors.append("startDate must be a valid YYYY-MM-DD date.")

    if "currentValue" in data:
        cv = data["currentValue"]
        if isinstance(cv, bool) or not isinstance(cv, (int, float)) or cv < 0:
            errors.append("currentValue must be a non-negative number.")

    if "targetValue" in data:
        tv = data["targetValue"]
        if isinstance(tv, bool) or not isinstance(tv, (int, float)) or tv <= 0:
            errors.append("targetValue must be a positive number.")

    if "milestones" in data:
        ms_list = data["milestones"]
        if not isinstance(ms_list, list):
            errors.append("milestones must be a list.")
        else:
            for m in ms_list:
                if not isinstance(m, dict) or not isinstance(m.get("title"), str) or not m["title"].strip():
                    errors.append("Each milestone must have a non-empty title.")
                tasks = m.get("tasks", [])
                if not isinstance(tasks, list):
                    errors.append("Milestone tasks must be a list.")
                else:
                    for t in tasks:
                        if not isinstance(t, dict) or not isinstance(t.get("title"), str):
                            errors.append("Each subtask must have a string title.")
                        elif t.get("kind", "task") not in VALID_SUBTASK_KINDS:
                            errors.append(f"Subtask kind must be in {sorted(VALID_SUBTASK_KINDS)}.")

    return len(errors) == 0, errors


def validate_routine_payload(data: Any, partial: bool = False) -> Tuple[bool, List[str]]:
    errors: List[str] = []
    if not isinstance(data, dict):
        return False, ["Routine payload must be a JSON object."]
    if not partial or "name" in data:
        name = data.get("name")
        if not isinstance(name, str) or not name.strip() or len(name.strip()) > 120:
            errors.append("Routine name must be a non-empty string up to 120 characters.")
    if "kind" in data and data["kind"] not in VALID_ROUTINE_KINDS:
        errors.append(f"Routine kind must be one of {sorted(VALID_ROUTINE_KINDS)}.")
    if "steps" in data:
        steps = data["steps"]
        if not isinstance(steps, list):
            errors.append("Routine steps must be a list.")
        else:
            for s in steps:
                if not isinstance(s, dict) or not isinstance(s.get("title"), str) or not s["title"].strip():
                    errors.append("Each routine step requires a non-empty title.")
                if "time" in s and not is_valid_time_str(s["time"]):
                    errors.append("Routine step time must be HH:mm.")
                dur = s.get("durationMinutes", 5)
                if isinstance(dur, bool) or not isinstance(dur, (int, float)) or dur < 1 or dur > 600:
                    errors.append("Routine step durationMinutes must be between 1 and 600.")
    return len(errors) == 0, errors


def validate_challenge_payload(data: Any, partial: bool = False) -> Tuple[bool, List[str]]:
    errors: List[str] = []
    if not isinstance(data, dict):
        return False, ["Challenge payload must be a JSON object."]
    if not partial or "title" in data:
        title = data.get("title")
        if not isinstance(title, str) or not title.strip() or len(title.strip()) > 120:
            errors.append("Challenge title must be a non-empty string up to 120 characters.")
    if not partial or "durationDays" in data:
        dur = data.get("durationDays")
        if isinstance(dur, bool) or not isinstance(dur, int) or not (3 <= dur <= 365):
            errors.append("durationDays must be an integer between 3 and 365.")
    if not partial or "startDate" in data:
        if not is_valid_date_key(data.get("startDate")):
            errors.append("startDate must be a valid YYYY-MM-DD date.")
    return len(errors) == 0, errors


def validate_journal_payload(data: Any, partial: bool = False) -> Tuple[bool, List[str]]:
    errors: List[str] = []
    if not isinstance(data, dict):
        return False, ["Journal entry payload must be a JSON object."]
    if not partial or "date" in data:
        if not is_valid_date_key(data.get("date")):
            errors.append("Journal date must be a valid YYYY-MM-DD date.")
    if "mood" in data and data["mood"] not in VALID_MOODS:
        errors.append(f"mood must be one of {sorted(VALID_MOODS)}.")
    if not partial:
        title = str(data.get("title") or "").strip()
        content = str(data.get("content") or "").strip()
        if not title and not content:
            errors.append("Journal entry requires at least a title or reflection content.")
    return len(errors) == 0, errors


def validate_timer_session_payload(data: Any) -> Tuple[bool, List[str]]:
    errors: List[str] = []
    if not isinstance(data, dict):
        return False, ["Timer session payload must be a JSON object."]
    if data.get("mode") not in VALID_TIMER_MODES:
        errors.append(f"mode must be one of {sorted(VALID_TIMER_MODES)}.")
    dur = data.get("durationSeconds")
    comp = data.get("completedSeconds")
    if isinstance(dur, bool) or not isinstance(dur, (int, float)) or dur < 1 or dur > 43200:
        errors.append("durationSeconds must be between 1 and 43200.")
    if isinstance(comp, bool) or not isinstance(comp, (int, float)) or comp < 0 or comp > 43200:
        errors.append("completedSeconds must be between 0 and 43200.")
    if not is_valid_date_key(data.get("date")):
        errors.append("date must be a valid YYYY-MM-DD calendar date.")
    return len(errors) == 0, errors


def validate_reminder_payload(data: Any, partial: bool = False) -> Tuple[bool, List[str]]:
    errors: List[str] = []
    if not isinstance(data, dict):
        return False, ["Reminder payload must be a JSON object."]
    if not partial or "title" in data:
        title = data.get("title")
        if not isinstance(title, str) or not title.strip() or len(title.strip()) > 120:
            errors.append("Reminder title must be a non-empty string up to 120 characters.")
    if not partial or "time" in data:
        if not is_valid_time_str(data.get("time")):
            errors.append("Reminder time must be in HH:mm 24-hour format.")
    if "daysOfWeek" in data:
        days = data["daysOfWeek"]
        if (
            not isinstance(days, list)
            or not days
            or not all(isinstance(d, int) and not isinstance(d, bool) and 0 <= d <= 6 for d in days)
        ):
            errors.append("daysOfWeek must be a non-empty list of integers in 0..6.")
    return len(errors) == 0, errors


def validate_settings_payload(data: Any) -> Tuple[bool, List[str]]:
    errors: List[str] = []
    if not isinstance(data, dict):
        return False, ["Settings payload must be a JSON object."]
    if "theme" in data and data["theme"] not in ("light", "dark"):
        errors.append("theme must be 'light' or 'dark'.")
    if "weekStart" in data and data["weekStart"] not in (0, 1):
        errors.append("weekStart must be 0 (Sunday) or 1 (Monday).")
    if "dateFormat" in data and data["dateFormat"] not in VALID_DATE_FORMATS:
        errors.append(f"dateFormat must be one of {sorted(VALID_DATE_FORMATS)}.")
    if "categories" in data:
        cats = data["categories"]
        if not isinstance(cats, list) or not cats or not all(isinstance(c, str) and c.strip() for c in cats):
            errors.append("categories must be a non-empty list of strings.")
    return len(errors) == 0, errors


def validate_store_integrity(raw: Any) -> Dict[str, Any]:
    errors: List[str] = []
    if not isinstance(raw, dict):
        return {
            "valid": False,
            "errors": ["Store payload is not a JSON object."],
            "summary": {
                "habits": 0,
                "logs": 0,
                "goals": 0,
                "routines": 0,
                "challenges": 0,
                "journal": 0,
                "timerSessions": 0,
                "reminders": 0,
            },
        }

    if not isinstance(raw.get("settings"), dict):
        errors.append("Missing settings object.")
    for list_field in ("habits", "logs", "goals", "routines", "challenges", "journal"):
        if not isinstance(raw.get(list_field), list):
            errors.append(f"Missing {list_field} array.")

    seen_habit_ids = set()
    for h in raw.get("habits") or []:
        if not isinstance(h, dict) or not h.get("id") or not h.get("name"):
            errors.append("Found habit without id or name.")
            continue
        if h["id"] in seen_habit_ids:
            errors.append(f"Duplicate habit ID detected: {h['id']}")
        seen_habit_ids.add(h["id"])

    for l in raw.get("logs") or []:
        if not isinstance(l, dict) or not l.get("habitId") or not is_valid_date_key(l.get("date")):
            errors.append(f"Invalid log date or habitId on log {l.get('id') if isinstance(l, dict) else 'unknown'}")

    return {
        "valid": len(errors) == 0,
        "errors": errors,
        "summary": {
            "habits": len(raw.get("habits") or []) if isinstance(raw.get("habits"), list) else 0,
            "logs": len(raw.get("logs") or []) if isinstance(raw.get("logs"), list) else 0,
            "goals": len(raw.get("goals") or []) if isinstance(raw.get("goals"), list) else 0,
            "routines": len(raw.get("routines") or []) if isinstance(raw.get("routines"), list) else 0,
            "challenges": len(raw.get("challenges") or []) if isinstance(raw.get("challenges"), list) else 0,
            "journal": len(raw.get("journal") or []) if isinstance(raw.get("journal"), list) else 0,
            "timerSessions": len(raw.get("timerSessions") or []) if isinstance(raw.get("timerSessions"), list) else 0,
            "reminders": len(raw.get("reminders") or []) if isinstance(raw.get("reminders"), list) else 0,
        },
    }
