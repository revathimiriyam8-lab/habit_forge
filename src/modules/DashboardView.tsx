import React, { useMemo } from 'react';
import { ArrowRight, Check, Flame, Plus, Target } from 'lucide-react';
import { useHabitForge } from '../context/HabitForgeContext.tsx';
import {
  addDays,
  buildLogIndex,
  calculateDailySummary,
  calculateGoalProgress,
  calculateHabitStats,
  computeAnalytics,
  formatDisplayDate,
  getLogProgressRatio,
  isHabitCompletedOnDate,
  isHabitScheduledOnDate,
} from '../engine/habitEngine.ts';

export const DashboardView: React.FC = () => {
  const {
    store,
    todayKey,
    toggleHabitCompletion,
    upsertHabitLog,
    setActiveRoute,
  } = useHabitForge();

  const widgets = store.settings.dashboardWidgets;

  const {
    activeHabits,
    todayScheduled,
    completedHabits,
    pendingHabits,
    todaySummary,
    weeklySummary,
    monthlySummary,
    habitStatsList,
    activeGoals,
    recent7Days,
  } = useMemo(() => {
    const active = store.habits.filter((h) => !h.archived);
    const logIdx = buildLogIndex(store.logs);
    const scheduledToday = active.filter((h) => isHabitScheduledOnDate(h, todayKey));

    const completed = scheduledToday.filter((h) =>
      isHabitCompletedOnDate(h, logIdx.get(`${h.id}::${todayKey}`))
    );
    const pending = scheduledToday.filter(
      (h) => !isHabitCompletedOnDate(h, logIdx.get(`${h.id}::${todayKey}`))
    );

    const todaySum = calculateDailySummary(active, store.logs, todayKey);
    const analytics = computeAnalytics(active, store.logs, todayKey, store.settings.weekStart, 30);

    // Last 7 days average
    const last7 = analytics.dailySeries.slice(-7);
    const weekScheduled = last7.reduce((a, b) => a + b.scheduled, 0);
    const weekCompleted = last7.reduce((a, b) => a + b.completed, 0);
    const weekPct = weekScheduled > 0 ? Math.round((weekCompleted / weekScheduled) * 100) : 0;

    // Last 30 days monthly stats
    const monthScheduled = analytics.dailySeries.reduce((a, b) => a + b.scheduled, 0);
    const monthCompleted = analytics.dailySeries.reduce((a, b) => a + b.completed, 0);
    const monthPct = monthScheduled > 0 ? Math.round((monthCompleted / monthScheduled) * 100) : 0;

    const statsList = active
      .map((habit) => ({
        habit,
        stats: calculateHabitStats(habit, store.logs, todayKey, store.settings.weekStart),
      }))
      .sort((a, b) => b.stats.currentStreak - a.stats.currentStreak);

    const goals = store.goals
      .filter((g) => g.status === 'active')
      .map((goal) => ({ goal, progress: calculateGoalProgress(goal) }));

    return {
      activeHabits: active,
      todayScheduled: scheduledToday,
      completedHabits: completed,
      pendingHabits: pending,
      todaySummary: todaySum,
      weeklySummary: { pct: weekPct, completed: weekCompleted, scheduled: weekScheduled },
      monthlySummary: {
        pct: monthPct,
        completed: monthCompleted,
        scheduled: monthScheduled,
        overallConsistency: analytics.overallConsistency,
      },
      habitStatsList: statsList,
      activeGoals: goals,
      recent7Days: last7,
    };
  }, [store.habits, store.logs, store.goals, store.settings.weekStart, todayKey]);

  const logIndex = useMemo(() => buildLogIndex(store.logs), [store.logs]);
  const topStreak = habitStatsList[0]?.stats.currentStreak ?? 0;

  return (
    <div className="space-y-0 divide-y divide-[#493B54]/10 dark:divide-[#BCA9DC]/12">
      {/* Greeting & Calm Focal Summary */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 px-6 py-6 bg-white dark:bg-[#25202C]">
        <div>
          <p className="text-sm text-[#493B54]/70 dark:text-[#BCA9DC]/80">
            {formatDisplayDate(todayKey, store.settings.dateFormat)} · Personal Daily System
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#302B34] dark:text-[#FFF9F0]">
            Good rhythm, {store.settings.userName || 'Friend'}
          </h2>
          <p className="mt-1.5 text-sm text-[#302B34]/75 dark:text-[#E9E1F5]/75 max-w-xl">
            {todayScheduled.length === 0
              ? 'No habits scheduled for today. Create your first habit to begin building consistency.'
              : `${completedHabits.length} of ${todayScheduled.length} scheduled habits completed today (${todaySummary.completionPercentage}% daily progress).`}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setActiveRoute('tracker')}
            className="px-4 py-2 rounded-lg text-sm font-medium border border-[#493B54]/20 dark:border-[#BCA9DC]/25 text-[#493B54] dark:text-[#E9E1F5] hover:bg-[#E9E1F5]/50 dark:hover:bg-[#302B34] transition-colors whitespace-nowrap"
          >
            Open Daily Tracker
          </button>
          <button
            type="button"
            onClick={() => setActiveRoute('timer')}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-[#493B54] text-[#FFF9F0] hover:bg-[#302B34] dark:bg-[#BCA9DC] dark:text-[#1C1821] dark:hover:bg-[#E9E1F5] transition-colors whitespace-nowrap"
          >
            Start Focus Timer
          </button>
        </div>
      </section>

      {/* Primary KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-5">
          <div className="text-xs font-medium text-[#493B54]/70 dark:text-[#BCA9DC]/75">
            Daily Completion
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-3xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
              {todaySummary.completionPercentage}%
            </span>
            <span className="text-xs font-mono tabular-nums text-[#493B54]/70 dark:text-[#BCA9DC]/75">
              {completedHabits.length}/{todayScheduled.length} done
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-[#E9E1F5] dark:bg-[#383044] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#493B54] dark:bg-[#BCA9DC] transition-all duration-300"
              style={{ width: `${todaySummary.completionPercentage}%` }}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-5">
          <div className="text-xs font-medium text-[#493B54]/70 dark:text-[#BCA9DC]/75">
            Weekly Adherence (7d)
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-3xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
              {weeklySummary.pct}%
            </span>
            <span className="text-xs font-mono tabular-nums text-[#493B54]/70 dark:text-[#BCA9DC]/75">
              {weeklySummary.completed}/{weeklySummary.scheduled}
            </span>
          </div>
          <p className="mt-3 text-xs text-[#302B34]/65 dark:text-[#E9E1F5]/65">
            Scheduled days only · rest days excluded
          </p>
        </div>

        <div className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-5">
          <div className="text-xs font-medium text-[#493B54]/70 dark:text-[#BCA9DC]/75">
            Active Leading Streak
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-3xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
              {topStreak}
            </span>
            <span className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">
              {habitStatsList[0]?.habit.schedule.type === 'times_per_week' ? 'weeks' : 'days'}
            </span>
          </div>
          <p className="mt-3 text-xs text-[#302B34]/65 dark:text-[#E9E1F5]/65 truncate">
            {habitStatsList[0] ? habitStatsList[0].habit.name : 'No active streak yet'}
          </p>
