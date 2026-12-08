"""
Deterministic Python Habit, Streak, Calendar, Goal, Challenge, Analytics, and Report Engine.
Uses Python standard datetime, statistics, csv, and io libraries.
Strictly deterministic: never generates fake or hardcoded progress numbers.
"""
from __future__ import annotations

import calendar
import csv
import io
import math
import statistics
from datetime import date, datetime, timedelta
from typing import Any, Dict, List, Optional, Tuple


def get_today_key(now: Optional[date] = None) -> str:
    d = now or date.today()
    return d.strftime("%Y-%m-%d")


def parse_date_key(date_key: str) -> date:
    return datetime.strptime(date_key, "%Y-%m-%d").date()


def format_date_key(d: date) -> str:
    return d.strftime("%Y-%m-%d")


def add_days(date_key: str, delta: int) -> str:
    return format_date_key(parse_date_key(date_key) + timedelta(days=delta))


def diff_days(start_key: str, end_key: str) -> int:
    return (parse_date_key(end_key) - parse_date_key(start_key)).days


def is_leap_year(year: int) -> bool:
    return calendar.isleap(year)


def get_days_in_month(year: int, month: int) -> int:
    """month is 1..12."""
    return calendar.monthrange(year, month)[1]


def get_js_weekday(date_key: str) -> int:
    """Return 0=Sunday .. 6=Saturday to match HabitForge schedule schema."""
    # Python weekday(): 0=Mon..6=Sun -> convert to 0=Sun..6=Sat
    return (parse_date_key(date_key).weekday() + 1) % 7


def get_start_of_week(date_key: str, week_start: int = 1) -> str:
    dow = get_js_weekday(date_key)
    diff = (dow - week_start + 7) % 7
    return add_days(date_key, -diff)


def get_week_dates(date_key: str, week_start: int = 1) -> List[str]:
    start = get_start_of_week(date_key, week_start)
    return [add_days(start, i) for i in range(7)]


def get_month_dates(year: int, month: int) -> List[str]:
    count = get_days_in_month(year, month)
    return [f"{year:04d}-{month:02d}-{day:02d}" for day in range(1, count + 1)]


def is_habit_scheduled_on_date(habit: Dict[str, Any], date_key: str) -> bool:
    """
    Validate whether a habit is scheduled on date_key.
    Unscheduled days are treated as rest days and never break streaks.
    """
    start_date = habit.get("startDate", "1970-01-01")
    if date_key < start_date:
        return False

    schedule = habit.get("schedule") or {"type": "daily"}
    stype = schedule.get("type", "daily")
    dow = get_js_weekday(date_key)
    dom = parse_date_key(date_key).day

    if stype == "daily":
        return True
    if stype == "weekdays":
        return 1 <= dow <= 5
    if stype == "weekends":
        return dow in (0, 6)
    if stype == "specific_days":
        return dow in (schedule.get("daysOfWeek") or [])
    if stype == "monthly_days":
        return dom in (schedule.get("daysOfMonth") or [1])
    if stype == "times_per_week":
        return True
    return True


def build_log_index(logs: List[Dict[str, Any]]) -> Dict[Tuple[str, str], Dict[str, Any]]:
    idx: Dict[Tuple[str, str], Dict[str, Any]] = {}
    for log in logs:
        hid = log.get("habitId")
        dk = log.get("date")
        if hid and dk:
            idx[(hid, dk)] = log
    return idx


def get_log_progress_ratio(habit: Dict[str, Any], log: Optional[Dict[str, Any]]) -> float:
    if not log:
        return 0.0
    if habit.get("trackingType") == "boolean":
        return 1.0 if log.get("completed") else 0.0
    target = max(float(habit.get("targetValue") or 1), 0.0001)
    val = float(log.get("value") or 0)
    if log.get("completed") and val <= 0:
        return 1.0
    return max(0.0, min(1.0, val / target))


def is_habit_completed_on_date(habit: Dict[str, Any], log: Optional[Dict[str, Any]]) -> bool:
    if not log:
        return False
    if habit.get("trackingType") == "boolean":
        return bool(log.get("completed"))
    target = max(float(habit.get("targetValue") or 1), 0.0001)
    return bool(log.get("completed")) or float(log.get("value") or 0) >= target


def calculate_habit_stats(
    habit: Dict[str, Any],
    logs: List[Dict[str, Any]],
    today_key: Optional[str] = None,
    week_start: int = 1,
) -> Dict[str, Any]:
    today = today_key or get_today_key()
    hid = habit["id"]
    habit_logs = [l for l in logs if l.get("habitId") == hid]
    log_by_date = {l["date"]: l for l in habit_logs if l.get("date")}

    total_completions = 0
    last_completed: Optional[str] = None
    for l in habit_logs:
        dk = l.get("date", "")
        if dk <= today and is_habit_completed_on_date(habit, l):
            total_completions += 1
            if last_completed is None or dk > last_completed:
                last_completed = dk

    schedule = habit.get("schedule") or {"type": "daily"}
    stype = schedule.get("type", "daily")
    start_date = habit.get("startDate") or today

    if stype == "times_per_week":
        target_per_week = max(1, min(7, int(schedule.get("timesPerWeek") or 3)))
        start_week = get_start_of_week(start_date, week_start)
        current_week = get_start_of_week(today, week_start)

        weeks: List[Dict[str, Any]] = []
        cursor = start_week
        while cursor <= current_week:
            dates = [add_days(cursor, i) for i in range(7)]
            count = sum(
                1
                for dk in dates
                if dk <= today and is_habit_completed_on_date(habit, log_by_date.get(dk))
            )
            weeks.append({"weekStart": cursor, "count": count, "met": count >= target_per_week})
            cursor = add_days(cursor, 7)

        longest_streak = 0
        run = 0
        for w in weeks:
            if w["met"]:
                run += 1
                longest_streak = max(longest_streak, run)
            elif w["weekStart"] != current_week:
                run = 0

        current_streak = 0
        for idx in range(len(weeks) - 1, -1, -1):
            w = weeks[idx]
            if w["met"]:
                current_streak += 1
            elif idx == len(weeks) - 1:
                continue
            else:
                break

        total_expected = max(1, len(weeks) * target_per_week)
        completion_rate = min(100, round((total_completions / total_expected) * 100))

        this_week_dates = get_week_dates(today, week_start)
        this_week_done = sum(
            1
            for dk in this_week_dates
            if dk <= today and is_habit_completed_on_date(habit, log_by_date.get(dk))
        )
        weekly_consistency = min(100, round((this_week_done / target_per_week) * 100))

        last4 = weeks[-4:]
        last4_done = sum(min(w["count"], target_per_week) for w in last4)
        monthly_consistency = (
            min(100, round((last4_done / (len(last4) * target_per_week)) * 100)) if last4 else 0
        )

        consistency_score = round(
            weekly_consistency * 0.4 + monthly_consistency * 0.4 + completion_rate * 0.2
        )

        return {
            "habitId": hid,
            "currentStreak": current_streak,
            "longestStreak": longest_streak,
            "totalCompletions": total_completions,
            "scheduledCount": total_expected,
            "completionRate": completion_rate,
            "weeklyConsistency": weekly_consistency,
            "monthlyConsistency": monthly_consistency,
            "consistencyScore": consistency_score,
            "lastCompletedDate": last_completed,
        }

    # Day-based schedules (daily, weekdays, weekends, specific_days, monthly_days)
    effective_start = start_date if start_date <= today else today
    span_days = max(0, diff_days(effective_start, today))

    scheduled_count = 0
    scheduled_completed = 0
    longest_streak = 0
    running = 0

    for offset in range(span_days + 1):
        dk = add_days(effective_start, offset)
        if not is_habit_scheduled_on_date(habit, dk):
            continue
        scheduled_count += 1
        done = is_habit_completed_on_date(habit, log_by_date.get(dk))
        if done:
            scheduled_completed += 1
            running += 1
            longest_streak = max(longest_streak, running)
        elif dk != today:
            running = 0

    current_streak = 0
    for offset in range(span_days + 1):
        dk = add_days(today, -offset)
        if dk < start_date:
            break
        if not is_habit_scheduled_on_date(habit, dk):
            continue
        done = is_habit_completed_on_date(habit, log_by_date.get(dk))
        if done:
            current_streak += 1
        elif offset == 0:
            continue
        else:
            break

    completion_rate = round((scheduled_completed / scheduled_count) * 100) if scheduled_count > 0 else 0

    week_scheduled = 0
    week_done = 0
    for i in range(7):
        dk = add_days(today, -i)
        if dk < start_date:
            continue
        if is_habit_scheduled_on_date(habit, dk):
            week_scheduled += 1
            if is_habit_completed_on_date(habit, log_by_date.get(dk)):
                week_done += 1
    weekly_consistency = round((week_done / week_scheduled) * 100) if week_scheduled > 0 else 0

    month_scheduled = 0
    month_done = 0
    for i in range(30):
        dk = add_days(today, -i)
        if dk < start_date:
            continue
        if is_habit_scheduled_on_date(habit, dk):
            month_scheduled += 1
            if is_habit_completed_on_date(habit, log_by_date.get(dk)):
                month_done += 1
    monthly_consistency = round((month_done / month_scheduled) * 100) if month_scheduled > 0 else 0

    consistency_score = round(
        weekly_consistency * 0.45 + monthly_consistency * 0.35 + completion_rate * 0.2
    )

    return {
        "habitId": hid,
        "currentStreak": current_streak,
        "longestStreak": longest_streak,
        "totalCompletions": total_completions,
        "scheduledCount": scheduled_count,
        "completionRate": completion_rate,
        "weeklyConsistency": weekly_consistency,
        "monthlyConsistency": monthly_consistency,
        "consistencyScore": consistency_score,
        "lastCompletedDate": last_completed,
    }


def calculate_daily_summary(
    habits: List[Dict[str, Any]],
    logs: List[Dict[str, Any]],
    date_key: str,
    log_index: Optional[Dict[Tuple[str, str], Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    active_habits = [
        h for h in habits if not h.get("archived") and is_habit_scheduled_on_date(h, date_key)
    ]
    idx = log_index if log_index is not None else build_log_index(logs)

    completed_count = 0
    partial_ratio_sum = 0.0
    for h in active_habits:
        log = idx.get((h["id"], date_key))
        partial_ratio_sum += get_log_progress_ratio(h, log)
        if is_habit_completed_on_date(h, log):
            completed_count += 1

    scheduled_count = len(active_habits)
    pending_count = max(0, scheduled_count - completed_count)
    completion_pct = (
        round((partial_ratio_sum / scheduled_count) * 100) if scheduled_count > 0 else 0
    )

    return {
        "date": date_key,
        "scheduledCount": scheduled_count,
        "completedCount": completed_count,
        "pendingCount": pending_count,
        "partialRatioSum": round(partial_ratio_sum, 4),
        "completionPercentage": completion_pct,
    }


