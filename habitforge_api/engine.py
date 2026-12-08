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


def calculate_goal_progress(
    goal: Dict[str, Any], today_key: Optional[str] = None
) -> Dict[str, Any]:
    today = today_key or get_today_key()
    deadline = goal.get("deadline") or today
    days_remaining = diff_days(today, deadline)
    status = goal.get("status", "active")
    is_overdue = status == "active" and days_remaining < 0

    milestones = goal.get("milestones") or []
    total_milestones = len(milestones)
    completed_milestones = 0
    total_subtasks = 0
    completed_subtasks = 0

    for m in milestones:
        tasks = m.get("tasks") or []
        if tasks:
            total_subtasks += len(tasks)
            done = sum(1 for t in tasks if t.get("completed"))
            completed_subtasks += done
            if m.get("completed") or done == len(tasks):
                completed_milestones += 1
        elif m.get("completed"):
            completed_milestones += 1

    if status == "completed":
        return {
            "percentage": 100,
            "completedMilestones": completed_milestones,
            "totalMilestones": total_milestones,
            "completedSubtasks": completed_subtasks,
            "totalSubtasks": total_subtasks,
            "daysRemaining": days_remaining,
            "isOverdue": False,
        }

    mode = goal.get("measurementMode", "milestones")
    target_val = float(goal.get("targetValue") or 0)
    current_val = float(goal.get("currentValue") or 0)

    percentage = 0
    if mode == "target" and target_val > 0:
        percentage = max(0, min(100, round((current_val / target_val) * 100)))
    elif total_subtasks > 0:
        percentage = round((completed_subtasks / total_subtasks) * 100)
    elif total_milestones > 0:
        percentage = round((completed_milestones / total_milestones) * 100)
    elif target_val > 0:
        percentage = max(0, min(100, round((current_val / target_val) * 100)))

    return {
        "percentage": percentage,
        "completedMilestones": completed_milestones,
        "totalMilestones": total_milestones,
        "completedSubtasks": completed_subtasks,
        "totalSubtasks": total_subtasks,
        "daysRemaining": days_remaining,
        "isOverdue": is_overdue,
    }


def calculate_challenge_progress(
    challenge: Dict[str, Any], today_key: Optional[str] = None
) -> Dict[str, Any]:
    today = today_key or get_today_key()
    duration = max(1, int(challenge.get("durationDays") or 7))
    start_date = challenge.get("startDate") or today
    end_date = add_days(start_date, duration - 1)

    valid_dates = {
        d for d in (challenge.get("completedDates") or []) if start_date <= d <= end_date
    }
    completed_count = len(valid_dates)
    percentage = min(100, round((completed_count / duration) * 100))
    elapsed = max(0, min(duration, diff_days(start_date, today) + 1))

    return {
        "completedCount": completed_count,
        "percentage": percentage,
        "elapsed": elapsed,
        "endDate": end_date,
        "isCompleted": completed_count >= duration,
    }


def compute_analytics(
    habits: List[Dict[str, Any]],
    logs: List[Dict[str, Any]],
    today_key: Optional[str] = None,
    week_start: int = 1,
    range_days: int = 30,
) -> Dict[str, Any]:
    today = today_key or get_today_key()
    range_days = max(7, min(365, int(range_days)))
    active_habits = [h for h in habits if not h.get("archived")]
    log_idx = build_log_index(logs)

    daily_series: List[Dict[str, Any]] = []
    for idx in range(range_days):
        dk = add_days(today, -(range_days - 1 - idx))
        summary = calculate_daily_summary(active_habits, logs, dk, log_idx)
        dt = parse_date_key(dk)
        daily_series.append(
            {
                "date": dk,
                "label": f"{dt.strftime('%b')} {dt.day}",
                "percentage": summary["completionPercentage"],
                "completed": summary["completedCount"],
                "scheduled": summary["scheduledCount"],
            }
        )

    # 7-day rolling mean via Python statistics
    daily_pcts = [pt["percentage"] for pt in daily_series]
    mean_daily_pct = round(statistics.mean(daily_pcts), 1) if daily_pcts else 0.0
    median_daily_pct = round(statistics.median(daily_pcts), 1) if daily_pcts else 0.0

    current_week_start = get_start_of_week(today, week_start)
    weekly_series: List[Dict[str, Any]] = []
    for idx in range(8):
        ws = add_days(current_week_start, -(7 - idx) * 7)
        scheduled = 0
        completed = 0
        for d in range(7):
            dk = add_days(ws, d)
            if dk > today:
                continue
            s = calculate_daily_summary(active_habits, logs, dk, log_idx)
            scheduled += s["scheduledCount"]
            completed += s["completedCount"]
        dt = parse_date_key(ws)
        weekly_series.append(
            {
                "weekStart": ws,
                "label": f"{dt.strftime('%b')} {dt.day}",
                "percentage": round((completed / scheduled) * 100) if scheduled > 0 else 0,
                "completed": completed,
                "scheduled": scheduled,
            }
        )

    today_dt = parse_date_key(today)
    monthly_series: List[Dict[str, Any]] = []
    for idx in range(6):
        offset_months = 5 - idx
        total_m = today_dt.year * 12 + (today_dt.month - 1) - offset_months
        y, m0 = divmod(total_m, 12)
        m = m0 + 1
        month_dates = [dk for dk in get_month_dates(y, m) if dk <= today]
        scheduled = 0
        completed = 0
        for dk in month_dates:
            s = calculate_daily_summary(active_habits, logs, dk, log_idx)
            scheduled += s["scheduledCount"]
            completed += s["completedCount"]
        label_dt = date(y, m, 1)
        monthly_series.append(
            {
                "monthKey": f"{y:04d}-{m:02d}",
                "label": label_dt.strftime("%b %y"),
                "percentage": round((completed / scheduled) * 100) if scheduled > 0 else 0,
                "completed": completed,
                "scheduled": scheduled,
            }
        )

    habit_comparisons = [
        {"habit": h, "stats": calculate_habit_stats(h, logs, today, week_start)}
        for h in active_habits
    ]
    habit_comparisons.sort(key=lambda item: item["stats"]["consistencyScore"], reverse=True)

    cat_map: Dict[str, Dict[str, int]] = {}
    for item in habit_comparisons:
        cat = item["habit"].get("category", "General")
        entry = cat_map.setdefault(
            cat, {"habitCount": 0, "rateSum": 0, "totalCompletions": 0}
        )
        entry["habitCount"] += 1
        entry["rateSum"] += item["stats"]["monthlyConsistency"]
        entry["totalCompletions"] += item["stats"]["totalCompletions"]

    category_stats = [
        {
            "category": cat,
            "habitCount": agg["habitCount"],
            "averageCompletion": round(agg["rateSum"] / agg["habitCount"])
            if agg["habitCount"] > 0
            else 0,
            "totalCompletions": agg["totalCompletions"],
        }
        for cat, agg in cat_map.items()
    ]
    category_stats.sort(key=lambda c: c["averageCompletion"], reverse=True)

    overall_consistency = (
        round(
            statistics.mean([item["stats"]["consistencyScore"] for item in habit_comparisons])
        )
        if habit_comparisons
        else 0
    )
    total_completions_all = sum(
        item["stats"]["totalCompletions"] for item in habit_comparisons
    )
    best_streak_overall = max(
        (item["stats"]["longestStreak"] for item in habit_comparisons), default=0
    )
    active_days = {
        l["date"] for l in logs if l.get("date") and (l.get("completed") or float(l.get("value") or 0) > 0)
    }

    return {
        "dailySeries": daily_series,
        "weeklySeries": weekly_series,
        "monthlySeries": monthly_series,
        "categoryStats": category_stats,
        "habitComparisons": habit_comparisons,
        "overallConsistency": overall_consistency,
        "totalCompletionsAllTime": total_completions_all,
        "bestStreakOverall": best_streak_overall,
        "activeDaysCount": len(active_days),
        "meanDailyPercentage": mean_daily_pct,
        "medianDailyPercentage": median_daily_pct,
        "computedBy": "python-engine",
    }


def build_csv(headers: List[str], rows: List[List[Any]]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")
    writer.writerow(headers)
    for row in rows:
        writer.writerow(row)
    return buf.getvalue()


def build_report(
    store: Dict[str, Any],
    report_type: str = "weekly",
    today_key: Optional[str] = None,
) -> Dict[str, Any]:
    today = today_key or get_today_key()
    week_start = int((store.get("settings") or {}).get("weekStart", 1))
    habits = store.get("habits") or []
    logs = store.get("logs") or []
    goals = store.get("goals") or []

    analytics30 = compute_analytics(habits, logs, today, week_start, 30)
    generated_at = datetime.utcnow().isoformat() + "Z"

    if report_type == "weekly":
        days = analytics30["dailySeries"][-7:]
        scheduled = sum(d["scheduled"] for d in days)
        completed = sum(d["completed"] for d in days)
        rate = round((completed / scheduled) * 100) if scheduled > 0 else 0
        csv_text = build_csv(
            ["Date", "Label", "Completed", "Scheduled", "Completion %"],
            [[d["date"], d["label"], d["completed"], d["scheduled"], d["percentage"]] for d in days],
        )
        return {
            "title": "Weekly Progress Report (Last 7 Days)",
            "json": {
                "type": "weekly",
                "generatedAt": generated_at,
                "rate": rate,
                "completed": completed,
                "scheduled": scheduled,
                "days": days,
            },
            "csv": csv_text,
        }

    if report_type == "monthly":
        days = analytics30["dailySeries"]
        scheduled = sum(d["scheduled"] for d in days)
        completed = sum(d["completed"] for d in days)
        rate = round((completed / scheduled) * 100) if scheduled > 0 else 0
        csv_text = build_csv(
            ["Date", "Completed", "Scheduled", "Completion %"],
            [[d["date"], d["completed"], d["scheduled"], d["percentage"]] for d in days],
        )
        return {
            "title": "Monthly Progress Report (Last 30 Days)",
            "json": {
                "type": "monthly",
                "generatedAt": generated_at,
                "rate": rate,
                "completed": completed,
                "scheduled": scheduled,
                "overallConsistency": analytics30["overallConsistency"],
                "days": days,
            },
            "csv": csv_text,
        }

    if report_type == "habits":
        comps = analytics30["habitComparisons"]
        csv_text = build_csv(
            [
                "Habit",
                "Category",
                "Schedule",
                "Current Streak",
                "Longest Streak",
                "Total Completions",
                "All-Time %",
                "7d %",
                "30d %",
                "Consistency Score",
            ],
            [
                [
                    c["habit"]["name"],
                    c["habit"]["category"],
                    (c["habit"].get("schedule") or {}).get("type", "daily"),
                    c["stats"]["currentStreak"],
                    c["stats"]["longestStreak"],
                    c["stats"]["totalCompletions"],
                    c["stats"]["completionRate"],
                    c["stats"]["weeklyConsistency"],
                    c["stats"]["monthlyConsistency"],
                    c["stats"]["consistencyScore"],
                ]
                for c in comps
            ],
        )
        return {
            "title": "Habit Performance Report",
            "json": {
                "type": "habits",
                "generatedAt": generated_at,
                "habits": [
                    {
                        "id": c["habit"]["id"],
                        "name": c["habit"]["name"],
                        "category": c["habit"]["category"],
                        **c["stats"],
                    }
                    for c in comps
                ],
            },
            "csv": csv_text,
        }

    # Goal achievement report
    goal_entries = [
        {"goal": g, "progress": calculate_goal_progress(g, today)} for g in goals
    ]
    csv_text = build_csv(
        [
            "Goal",
            "Category",
            "Status",
            "Priority",
            "Deadline",
            "Progress %",
            "Milestones Done",
            "Total Milestones",
        ],
        [
            [
                ge["goal"]["title"],
                ge["goal"]["category"],
                ge["goal"]["status"],
                ge["goal"]["priority"],
                ge["goal"]["deadline"],
                ge["progress"]["percentage"],
                ge["progress"]["completedMilestones"],
                ge["progress"]["totalMilestones"],
            ]
            for ge in goal_entries
        ],
    )
    return {
        "title": "Goal Achievement Report",
        "json": {
            "type": "goals",
            "generatedAt": generated_at,
            "goals": [
                {
                    "id": ge["goal"]["id"],
                    "title": ge["goal"]["title"],
                    "category": ge["goal"]["category"],
                    "status": ge["goal"]["status"],
                    "priority": ge["goal"]["priority"],
                    "deadline": ge["goal"]["deadline"],
                    **ge["progress"],
                }
                for ge in goal_entries
            ],
        },
        "csv": csv_text,
    }


