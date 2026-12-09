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

    const totalExpected = Math.max(1, weeks.length * targetPerWeek);
    const completionRate = Math.min(100, Math.round((totalCompletions / totalExpected) * 100));

    const thisWeekDates = getWeekDates(todayKey, weekStart);
    const thisWeekDone = thisWeekDates.filter(
      (dk) => dk <= todayKey && isHabitCompletedOnDate(habit, logByDate.get(dk))
    ).length;
    const weeklyConsistency = Math.min(100, Math.round((thisWeekDone / targetPerWeek) * 100));

    const last4Weeks = weeks.slice(-4);
    const last4Done = last4Weeks.reduce((s, w) => s + Math.min(w.count, targetPerWeek), 0);
    const monthlyConsistency =
      last4Weeks.length > 0
        ? Math.min(100, Math.round((last4Done / (last4Weeks.length * targetPerWeek)) * 100))
        : 0;

    const consistencyScore = Math.round(
      weeklyConsistency * 0.4 + monthlyConsistency * 0.4 + completionRate * 0.2
    );

    return {
      habitId: habit.id,
      currentStreak,
      longestStreak,
      totalCompletions,
      scheduledCount: totalExpected,
      completionRate,
      weeklyConsistency,
      monthlyConsistency,
      consistencyScore,
      lastCompletedDate,
    };
  }

  // Day-based schedules (daily, weekdays, weekends, specific_days, monthly_days)
  const start = habit.startDate <= todayKey ? habit.startDate : todayKey;
  const spanDays = Math.max(0, diffDays(start, todayKey));

  let scheduledCount = 0;
  let scheduledCompleted = 0;
  let longestStreak = 0;
  let running = 0;

  // Iterate forward from startDate to todayKey for longest streak & overall completion rate
  for (let offset = 0; offset <= spanDays; offset++) {
    const dk = addDays(start, offset);
    if (!isHabitScheduledOnDate(habit, dk)) {
      // Rest day: does not break streak, not counted as missed
      continue;
    }
    scheduledCount++;
    const done = isHabitCompletedOnDate(habit, logByDate.get(dk));
    if (done) {
      scheduledCompleted++;
      running++;
      if (running > longestStreak) longestStreak = running;
    } else if (dk !== todayKey) {
      // Missed a scheduled past day -> resets streak
      running = 0;
    }
  }

  // Current streak: walk backwards from todayKey; skip rest days; allow today to be pending without breaking streak from yesterday
  let currentStreak = 0;
  for (let offset = 0; offset <= spanDays; offset++) {
    const dk = addDays(todayKey, -offset);
    if (dk < habit.startDate) break;
    if (!isHabitScheduledOnDate(habit, dk)) {
      continue;
    }
    const done = isHabitCompletedOnDate(habit, logByDate.get(dk));
    if (done) {
      currentStreak++;
    } else if (offset === 0) {
      // Today isn't over yet; don't zero out an active streak if yesterday was completed
      continue;
    } else {
      break;
    }
  }

  const completionRate =
    scheduledCount > 0 ? Math.round((scheduledCompleted / scheduledCount) * 100) : 0;

  // Weekly consistency (last 7 days inclusive of today)
  let weekScheduled = 0;
  let weekDone = 0;
  for (let i = 0; i < 7; i++) {
    const dk = addDays(todayKey, -i);
    if (dk < habit.startDate) continue;
    if (isHabitScheduledOnDate(habit, dk)) {
      weekScheduled++;
      if (isHabitCompletedOnDate(habit, logByDate.get(dk))) weekDone++;
    }
  }
  const weeklyConsistency =
    weekScheduled > 0 ? Math.round((weekDone / weekScheduled) * 100) : 0;

  // Monthly consistency (last 30 days inclusive of today)
  let monthScheduled = 0;
  let monthDone = 0;
  for (let i = 0; i < 30; i++) {
    const dk = addDays(todayKey, -i);
    if (dk < habit.startDate) continue;
    if (isHabitScheduledOnDate(habit, dk)) {
      monthScheduled++;
      if (isHabitCompletedOnDate(habit, logByDate.get(dk))) monthDone++;
    }
  }
  const monthlyConsistency =
    monthScheduled > 0 ? Math.round((monthDone / monthScheduled) * 100) : 0;

  const consistencyScore = Math.round(
    weeklyConsistency * 0.45 + monthlyConsistency * 0.35 + completionRate * 0.2
  );

  return {
    habitId: habit.id,
    currentStreak,
    longestStreak,
    totalCompletions,
    scheduledCount,
    completionRate,
    weeklyConsistency,
    monthlyConsistency,
    consistencyScore,
    lastCompletedDate,
  };
}

export interface DailySummary {
  date: string;
  scheduledCount: number;
  completedCount: number;
  pendingCount: number;
  partialRatioSum: number;
  completionPercentage: number;
}

/**
 * Calculate completion percentage for a single date across active (non-archived) habits.
 */
export function calculateDailySummary(
  habits: Habit[],
  logs: HabitLog[],
  dateKey: string
): DailySummary {
  const activeHabits = habits.filter((h) => !h.archived && isHabitScheduledOnDate(h, dateKey));
  const logIndex = buildLogIndex(logs);

  let completedCount = 0;
  let partialRatioSum = 0;

  for (const h of activeHabits) {
    const log = logIndex.get(`${h.id}::${dateKey}`);
    const ratio = getLogProgressRatio(h, log);
    partialRatioSum += ratio;
    if (isHabitCompletedOnDate(h, log)) {
      completedCount++;
    }
  }

  const scheduledCount = activeHabits.length;
  const pendingCount = Math.max(0, scheduledCount - completedCount);
  const completionPercentage =
    scheduledCount > 0 ? Math.round((partialRatioSum / scheduledCount) * 100) : 0;

  return {
    date: dateKey,
    scheduledCount,
    completedCount,
    pendingCount,
    partialRatioSum,
    completionPercentage,
  };
}

/**
 * Deterministic goal completion percentage (0..100).
 */
export function calculateGoalProgress(goal: Goal): {
  percentage: number;
  completedMilestones: number;
  totalMilestones: number;
  completedSubtasks: number;
  totalSubtasks: number;
  daysRemaining: number;
  isOverdue: boolean;
} {
  const today = getTodayKey();
  const daysRemaining = diffDays(today, goal.deadline);
  const isOverdue = goal.status === 'active' && daysRemaining < 0;

  const totalMilestones = goal.milestones.length;
  let completedMilestones = 0;
  let totalSubtasks = 0;
  let completedSubtasks = 0;

  for (const m of goal.milestones) {
    if (m.tasks.length > 0) {
      totalSubtasks += m.tasks.length;
      const done = m.tasks.filter((t) => t.completed).length;
      completedSubtasks += done;
      if (m.completed || done === m.tasks.length) {
        completedMilestones++;
      }
    } else if (m.completed) {
      completedMilestones++;
    }
  }

  if (goal.status === 'completed') {
    return {
      percentage: 100,
      completedMilestones,
      totalMilestones,
      completedSubtasks,
      totalSubtasks,
      daysRemaining,
      isOverdue: false,
    };
  }

  let percentage = 0;
  if (goal.measurementMode === 'target' && goal.targetValue > 0) {
    percentage = Math.max(0, Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100)));
  } else if (totalSubtasks > 0) {
    percentage = Math.round((completedSubtasks / totalSubtasks) * 100);
  } else if (totalMilestones > 0) {
    percentage = Math.round((completedMilestones / totalMilestones) * 100);
  } else if (goal.targetValue > 0) {
    percentage = Math.max(0, Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100)));
  }

  return {
    percentage,
    completedMilestones,
    totalMilestones,
    completedSubtasks,
    totalSubtasks,
    daysRemaining,
    isOverdue,
  };
}

export function calculateChallengeProgress(challenge: Challenge, todayKey: string = getTodayKey()) {
  const validDates = new Set<string>();
  const endDate = addDays(challenge.startDate, challenge.durationDays - 1);
  for (const d of challenge.completedDates) {
    if (d >= challenge.startDate && d <= endDate) {
      validDates.add(d);
    }
  }
  const completedCount = validDates.size;
  const percentage =
    challenge.durationDays > 0
      ? Math.min(100, Math.round((completedCount / challenge.durationDays) * 100))
      : 0;
  const elapsed = Math.max(0, Math.min(challenge.durationDays, diffDays(challenge.startDate, todayKey) + 1));
  const isCompleted = completedCount >= challenge.durationDays;

  return {
    completedCount,
    percentage,
    elapsed,
    endDate,
    isCompleted,
  };
}

export interface AnalyticsBundle {
  dailySeries: { date: string; label: string; percentage: number; completed: number; scheduled: number }[];
  weeklySeries: { weekStart: string; label: string; percentage: number; completed: number; scheduled: number }[];
  monthlySeries: { monthKey: string; label: string; percentage: number; completed: number; scheduled: number }[];
  categoryStats: { category: string; habitCount: number; averageCompletion: number; totalCompletions: number }[];
  habitComparisons: {
    habit: Habit;
    stats: HabitStreakStats;
  }[];
  overallConsistency: number;
  totalCompletionsAllTime: number;
  bestStreakOverall: number;
  activeDaysCount: number;
}

export function computeAnalytics(
  habits: Habit[],
  logs: HabitLog[],
  todayKey: string = getTodayKey(),
  weekStart: 0 | 1 = 1,
  rangeDays = 30
): AnalyticsBundle {
  const activeHabits = habits.filter((h) => !h.archived);

  // Daily series for last `rangeDays`
  const dailySeries = Array.from({ length: rangeDays }, (_, idx) => {
    const dk = addDays(todayKey, -(rangeDays - 1 - idx));
    const summary = calculateDailySummary(activeHabits, logs, dk);
    const dt = parseDateKey(dk);
    const label = `${dt.toLocaleString('en-US', { month: 'short' })} ${dt.getDate()}`;
    return {
      date: dk,
      label,
      percentage: summary.completionPercentage,
      completed: summary.completedCount,
      scheduled: summary.scheduledCount,
    };
  });

  // Weekly series for last 8 weeks
  const currentWeekStart = getStartOfWeek(todayKey, weekStart);
  const weeklySeries = Array.from({ length: 8 }, (_, idx) => {
    const ws = addDays(currentWeekStart, -(7 - idx) * 7);
    let scheduled = 0;
    let completed = 0;
    for (let d = 0; d < 7; d++) {
      const dk = addDays(ws, d);
      if (dk > todayKey) continue;
      const sum = calculateDailySummary(activeHabits, logs, dk);
      scheduled += sum.scheduledCount;
      completed += sum.completedCount;
    }
    const dt = parseDateKey(ws);
    return {
      weekStart: ws,
      label: `${dt.toLocaleString('en-US', { month: 'short' })} ${dt.getDate()}`,
      percentage: scheduled > 0 ? Math.round((completed / scheduled) * 100) : 0,
      completed,
      scheduled,
    };
  });

  // Monthly series for last 6 months
  const todayDt = parseDateKey(todayKey);
  const monthlySeries = Array.from({ length: 6 }, (_, idx) => {
    const dt = new Date(todayDt.getFullYear(), todayDt.getMonth() - (5 - idx), 1);
    const y = dt.getFullYear();
    const m = dt.getMonth();
    const monthDates = getMonthDates(y, m).filter((dk) => dk <= todayKey);
    let scheduled = 0;
    let completed = 0;
    for (const dk of monthDates) {
      const sum = calculateDailySummary(activeHabits, logs, dk);
      scheduled += sum.scheduledCount;
      completed += sum.completedCount;
    }
    return {
      monthKey: `${y}-${String(m + 1).padStart(2, '0')}`,
      label: dt.toLocaleString('en-US', { month: 'short', year: '2-digit' }),
      percentage: scheduled > 0 ? Math.round((completed / scheduled) * 100) : 0,
      completed,
      scheduled,
    };
  });

  // Per-habit stats
  const habitComparisons = activeHabits
    .map((habit) => ({
      habit,
      stats: calculateHabitStats(habit, logs, todayKey, weekStart),
    }))
    .sort((a, b) => b.stats.consistencyScore - a.stats.consistencyScore);

  // Category aggregation
  const catMap = new Map<string, { habitCount: number; rateSum: number; totalCompletions: number }>();
  for (const item of habitComparisons) {
    const existing = catMap.get(item.habit.category) ?? {
      habitCount: 0,
      rateSum: 0,
      totalCompletions: 0,
    };
    existing.habitCount += 1;
    existing.rateSum += item.stats.monthlyConsistency;
    existing.totalCompletions += item.stats.totalCompletions;
    catMap.set(item.habit.category, existing);
  }
  const categoryStats = Array.from(catMap.entries())
    .map(([category, agg]) => ({
      category,
      habitCount: agg.habitCount,
      averageCompletion: agg.habitCount > 0 ? Math.round(agg.rateSum / agg.habitCount) : 0,
      totalCompletions: agg.totalCompletions,
    }))
    .sort((a, b) => b.averageCompletion - a.averageCompletion);

  const overallConsistency =
    habitComparisons.length > 0
      ? Math.round(
          habitComparisons.reduce((acc, item) => acc + item.stats.consistencyScore, 0) /
            habitComparisons.length
        )
      : 0;

  const totalCompletionsAllTime = habitComparisons.reduce(
    (acc, item) => acc + item.stats.totalCompletions,
    0
  );
  const bestStreakOverall = habitComparisons.reduce(
    (acc, item) => Math.max(acc, item.stats.longestStreak),
    0
  );

  const activeDaysSet = new Set<string>();
  for (const l of logs) {
    if (l.completed || l.value > 0) activeDaysSet.add(l.date);
  }

  return {
    dailySeries,
    weeklySeries,
    monthlySeries,
    categoryStats,
    habitComparisons,
    overallConsistency,
    totalCompletionsAllTime,
    bestStreakOverall,
    activeDaysCount: activeDaysSet.size,
  };
}

/**
 * Validate and sanitize imported or loaded store payload for local storage integrity checks.
 */
export function validateStoreIntegrity(raw: unknown): {
  valid: boolean;
  errors: string[];
  summary: {
    habits: number;
    logs: number;
    goals: number;
    routines: number;
    challenges: number;
    journal: number;
    timerSessions: number;
    reminders: number;
  };
} {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return {
      valid: false,
      errors: ['Store payload is not a JSON object.'],
      summary: { habits: 0, logs: 0, goals: 0, routines: 0, challenges: 0, journal: 0, timerSessions: 0, reminders: 0 },
    };
  }

  const data = raw as Partial<HabitForgeStore>;
  if (!data.settings || typeof data.settings !== 'object') errors.push('Missing settings object.');
  if (!Array.isArray(data.habits)) errors.push('Missing habits array.');
  if (!Array.isArray(data.logs)) errors.push('Missing logs array.');
  if (!Array.isArray(data.goals)) errors.push('Missing goals array.');
  if (!Array.isArray(data.routines)) errors.push('Missing routines array.');
  if (!Array.isArray(data.challenges)) errors.push('Missing challenges array.');
  if (!Array.isArray(data.journal)) errors.push('Missing journal array.');

  const habitIds = new Set<string>();
  if (Array.isArray(data.habits)) {
    for (const h of data.habits) {
      if (!h.id || !h.name) errors.push('Found habit without id or name.');
      if (habitIds.has(h.id)) errors.push(`Duplicate habit ID detected: ${h.id}`);
      habitIds.add(h.id);
    }
  }

  if (Array.isArray(data.logs)) {
    for (const l of data.logs) {
      if (!l.habitId || !/^\d{4}-\d{2}-\d{2}$/.test(l.date)) {
        errors.push(`Invalid log date or habitId on log ${l.id ?? 'unknown'}`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    summary: {
      habits: Array.isArray(data.habits) ? data.habits.length : 0,
      logs: Array.isArray(data.logs) ? data.logs.length : 0,
      goals: Array.isArray(data.goals) ? data.goals.length : 0,
      routines: Array.isArray(data.routines) ? data.routines.length : 0,
      challenges: Array.isArray(data.challenges) ? data.challenges.length : 0,
      journal: Array.isArray(data.journal) ? data.journal.length : 0,
      timerSessions: Array.isArray(data.timerSessions) ? data.timerSessions.length : 0,
      reminders: Array.isArray(data.reminders) ? data.reminders.length : 0,
    },
  };
}

export function buildCsvFromRows(headers: string[], rows: (string | number | boolean)[][]): string {
  const escape = (val: string | number | boolean) => {
    const s = String(val ?? '');
    if (/[",\n]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  return [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
}
