import type {
  Challenge,
  DateFormatPreference,
  Goal,
  Habit,
  HabitForgeStore,
  HabitLog,
} from '../types/habitforge.ts';

/**
 * Deterministic date helpers operating strictly in calendar YYYY-MM-DD strings
 * to prevent UTC midnight timezone shift bugs across time zones and DST/leap years.
 */

export function generateId(prefix = 'hf'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`;
}

export function getTodayKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0); // noon avoids DST midnight issues
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(dateKey: string, delta: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + delta);
  return formatDateKey(dt);
}

export function diffDays(startKey: string, endKey: string): number {
  const a = parseDateKey(startKey);
  const b = parseDateKey(endKey);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

export function getDayOfWeek(dateKey: string): number {
  return parseDateKey(dateKey).getDay(); // 0=Sun..6=Sat
}

export function getStartOfWeek(dateKey: string, weekStart: 0 | 1): string {
  const dow = getDayOfWeek(dateKey);
  const diff = (dow - weekStart + 7) % 7;
  return addDays(dateKey, -diff);
}

export function getWeekDates(dateKey: string, weekStart: 0 | 1): string[] {
  const start = getStartOfWeek(dateKey, weekStart);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function getMonthDates(year: number, monthIndex0: number): string[] {
  const count = getDaysInMonth(year, monthIndex0);
  const mm = String(monthIndex0 + 1).padStart(2, '0');
  return Array.from({ length: count }, (_, i) => `${year}-${mm}-${String(i + 1).padStart(2, '0')}`);
}

export function formatDisplayDate(dateKey: string, pref: DateFormatPreference = 'MMM d, yyyy'): string {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const dt = parseDateKey(dateKey);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const y = dt.getFullYear();
  const m = dt.getMonth() + 1;
  const d = dt.getDate();
  const mm = String(m).padStart(2, '0');
  const dd = String(d).padStart(2, '0');

  switch (pref) {
    case 'yyyy-MM-dd':
      return `${y}-${mm}-${dd}`;
    case 'dd/MM/yyyy':
      return `${dd}/${mm}/${y}`;
    case 'MM/dd/yyyy':
      return `${mm}/${dd}/${y}`;
    case 'MMM d, yyyy':
    default:
      return `${months[dt.getMonth()]} ${d}, ${y}`;
  }
}

export function formatShortWeekday(dayIndex: number): string {
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dayIndex] ?? '';
}

/**
 * Scheduled-day validation.
 * Unscheduled days are treated as rest days and never break streaks or count as missed.
 */
export function isHabitScheduledOnDate(habit: Habit, dateKey: string): boolean {
  if (dateKey < habit.startDate) return false;
  const dow = getDayOfWeek(dateKey);
  const dom = parseDateKey(dateKey).getDate();

  switch (habit.schedule.type) {
    case 'daily':
      return true;
    case 'weekdays':
      return dow >= 1 && dow <= 5;
    case 'weekends':
      return dow === 0 || dow === 6;
    case 'specific_days': {
      const days = habit.schedule.daysOfWeek ?? [];
      return days.includes(dow);
    }
    case 'monthly_days': {
      const days = habit.schedule.daysOfMonth ?? [1];
      return days.includes(dom);
    }
    case 'times_per_week':
      // Flexible weekly target: eligible every day of the week
      return true;
    default:
      return true;
  }
}

/**
 * Index logs for fast O(1) lookup by habitId + dateKey.
 */
export function buildLogIndex(logs: HabitLog[]): Map<string, HabitLog> {
  const map = new Map<string, HabitLog>();
  for (const log of logs) {
    map.set(`${log.habitId}::${log.date}`, log);
  }
  return map;
}

export function getLogProgressRatio(habit: Habit, log?: HabitLog): number {
  if (!log) return 0;
  if (habit.trackingType === 'boolean') {
    return log.completed ? 1 : 0;
  }
  const target = Math.max(habit.targetValue || 1, 0.0001);
  if (log.completed && log.value <= 0) return 1;
  return Math.max(0, Math.min(1, log.value / target));
}

export function isHabitCompletedOnDate(habit: Habit, log?: HabitLog): boolean {
  if (!log) return false;
  if (habit.trackingType === 'boolean') return Boolean(log.completed);
  return log.completed || log.value >= Math.max(habit.targetValue, 0.0001);
}

export interface HabitStreakStats {
  habitId: string;
  currentStreak: number;
  longestStreak: number;
  totalCompletions: number;
  scheduledCount: number;
  completionRate: number; // 0..100
  weeklyConsistency: number; // 0..100 (last 7 days or weekly quota)
  monthlyConsistency: number; // 0..100 (last 30 days)
  consistencyScore: number; // 0..100 deterministic score
  lastCompletedDate: string | null;
}

/**
 * Deterministic streak and consistency calculator.
 * Respects scheduled rest days and flexible times_per_week schedules.
 */
export function calculateHabitStats(
  habit: Habit,
  logs: HabitLog[],
  todayKey: string = getTodayKey(),
  weekStart: 0 | 1 = 1
): HabitStreakStats {
  const habitLogs = logs.filter((l) => l.habitId === habit.id);
  const logByDate = new Map<string, HabitLog>();
  for (const l of habitLogs) {
    logByDate.set(l.date, l);
  }

  let totalCompletions = 0;
  let lastCompletedDate: string | null = null;
  for (const l of habitLogs) {
    if (l.date <= todayKey && isHabitCompletedOnDate(habit, l)) {
      totalCompletions++;
      if (!lastCompletedDate || l.date > lastCompletedDate) {
        lastCompletedDate = l.date;
      }
    }
  }

  // Handle times_per_week using weekly quota streaks (consecutive met weeks)
  if (habit.schedule.type === 'times_per_week') {
    const targetPerWeek = Math.max(1, Math.min(7, habit.schedule.timesPerWeek ?? 3));
    const startWeek = getStartOfWeek(habit.startDate, weekStart);
    const currentWeek = getStartOfWeek(todayKey, weekStart);

    const weeks: { weekStart: string; count: number; met: boolean }[] = [];
    let cursor = startWeek;
    while (cursor <= currentWeek) {
      const dates = Array.from({ length: 7 }, (_, i) => addDays(cursor, i));
      let count = 0;
      for (const dk of dates) {
        if (dk <= todayKey && isHabitCompletedOnDate(habit, logByDate.get(dk))) {
          count++;
        }
      }
      weeks.push({ weekStart: cursor, count, met: count >= targetPerWeek });
      cursor = addDays(cursor, 7);
    }

    let longestStreak = 0;
    let run = 0;
    for (const w of weeks) {
      if (w.met) {
        run++;
        if (run > longestStreak) longestStreak = run;
      } else if (w.weekStart !== currentWeek) {
        run = 0;
      }
    }

    let currentStreak = 0;
    for (let i = weeks.length - 1; i >= 0; i--) {
      const w = weeks[i];
      if (w.met) {
        currentStreak++;
      } else if (i === weeks.length - 1) {
        // Current week is still in progress, check previous week
        continue;
      } else {
        break;
      }
    }
