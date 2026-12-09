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
        </div>

        <div className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-5">
          <div className="text-xs font-medium text-[#493B54]/70 dark:text-[#BCA9DC]/75">
            Active Goals & 30d Score
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-3xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
              {activeGoals.length}
            </span>
            <span className="text-xs font-mono tabular-nums text-[#493B54]/70 dark:text-[#BCA9DC]/75">
              {monthlySummary.pct}% 30d rate
            </span>
          </div>
          <p className="mt-3 text-xs text-[#302B34]/65 dark:text-[#E9E1F5]/65">
            Consistency score: <span className="font-mono tabular-nums">{monthlySummary.overallConsistency}/100</span>
          </p>
        </div>
      </section>

      {/* Primary Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols): Today's Habits + Weekly Rhythm */}
        <div className="lg:col-span-7 space-y-6">
          {widgets.showTodayHabits && (
            <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
                    Today’s Scheduled Habits
                  </h3>
                  <p className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75 mt-0.5">
                    {pendingHabits.length} pending · {completedHabits.length} completed
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveRoute('builder')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#493B54] dark:text-[#BCA9DC] hover:underline whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Habit
                </button>
              </div>

              {todayScheduled.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm text-[#302B34]/70 dark:text-[#E9E1F5]/70">
                    No habits are scheduled for today.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveRoute('builder')}
                    className="mt-3 px-4 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821]"
                  >
                    Create Your First Habit
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-[#493B54]/8 dark:divide-[#BCA9DC]/10">
                  {[...pendingHabits, ...completedHabits].map((habit) => {
                    const log = logIndex.get(`${habit.id}::${todayKey}`);
                    const done = isHabitCompletedOnDate(habit, log);
                    const ratio = getLogProgressRatio(habit, log);
                    const currentVal = log?.value ?? 0;

                    return (
                      <li
                        key={habit.id}
                        className="py-3.5 flex items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => toggleHabitCompletion(habit.id, todayKey)}
                            aria-label={done ? `Undo ${habit.name}` : `Complete ${habit.name}`}
                            className={`h-6 w-6 rounded-md border flex items-center justify-center transition-colors shrink-0 ${
                              done
                                ? 'bg-[#493B54] border-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:border-[#BCA9DC] dark:text-[#1C1821]'
                                : 'border-[#493B54]/30 dark:border-[#BCA9DC]/35 hover:border-[#493B54] dark:hover:border-[#BCA9DC]'
                            }`}
                          >
                            {done && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                          </button>

                          <div className="min-w-0">
                            <div
                              className={`text-sm font-medium truncate ${
                                done
                                  ? 'line-through text-[#302B34]/50 dark:text-[#E9E1F5]/45'
                                  : 'text-[#302B34] dark:text-[#FFF9F0]'
                              }`}
                            >
                              {habit.name}
                            </div>
                            <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70 flex items-center gap-1.5 mt-0.5">
                              <span>{habit.category}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {habit.trackingType === 'boolean'
                                  ? done
                                    ? 'Completed'
                                    : 'Pending'
                                  : `${currentVal}/${habit.targetValue} ${habit.unit}`}
                              </span>
                            </div>
                          </div>
                        </div>

                        {habit.trackingType !== 'boolean' ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <div className="hidden sm:block w-20 h-1.5 rounded-full bg-[#E9E1F5] dark:bg-[#383044] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#493B54] dark:bg-[#BCA9DC]"
                                style={{ width: `${Math.round(ratio * 100)}%` }}
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const step = habit.targetValue >= 100 ? Math.round(habit.targetValue / 10) : 1;
                                const next = currentVal + step;
                                upsertHabitLog(habit.id, todayKey, {
                                  value: next,
                                  completed: next >= habit.targetValue,
                                });
                              }}
                              className="px-2.5 py-1 rounded-md text-xs font-mono tabular-nums bg-[#E9E1F5] text-[#493B54] hover:bg-[#BCA9DC]/60 dark:bg-[#352C40] dark:text-[#E9E1F5] dark:hover:bg-[#493B54] transition-colors"
                            >
                              +{habit.targetValue >= 100 ? Math.round(habit.targetValue / 10) : 1}
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-[#493B54]/60 dark:text-[#BCA9DC]/65 shrink-0">
                            {habit.reminderTime ? habit.reminderTime : 'Flexible'}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {widgets.showWeeklyProgress && (
            <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
                    7-Day Completion Rhythm
                  </h3>
                  <p className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75 mt-0.5">
                    Daily scheduled habit adherence across the past week
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveRoute('analytics')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#493B54] dark:text-[#BCA9DC] hover:underline whitespace-nowrap"
                >
                  Full Analytics
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-5 grid grid-cols-7 gap-2 items-end h-40">
                {recent7Days.map((day) => {
                  const isToday = day.date === todayKey;
                  return (
                    <div key={day.date} className="flex flex-col items-center gap-2 h-full justify-end">
                      <span className="text-[11px] font-mono tabular-nums text-[#493B54]/75 dark:text-[#BCA9DC]/80">
                        {day.percentage}%
                      </span>
                      <div className="w-full max-w-[36px] h-24 rounded-lg bg-[#E9E1F5]/70 dark:bg-[#352C40] flex items-end overflow-hidden">
                        <div
                          className={`w-full rounded-t-md transition-all duration-300 ${
                            isToday
                              ? 'bg-[#493B54] dark:bg-[#BCA9DC]'
                              : 'bg-[#BCA9DC] dark:bg-[#7A6496]'
                          }`}
                          style={{ height: `${Math.max(4, day.percentage)}%` }}
                        />
                      </div>
                      <span
                        className={`text-[11px] whitespace-nowrap ${
                          isToday
                            ? 'font-semibold text-[#493B54] dark:text-[#FFF9F0]'
                            : 'text-[#493B54]/65 dark:text-[#BCA9DC]/65'
                        }`}
                      >
                        {day.label.split(' ')[1]} {day.label.split(' ')[0]}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Right Column (5 cols): Streaks, Active Goals, Monthly Stats, Recent Activity */}
        <div className="lg:col-span-5 space-y-6">
          {widgets.showStreaks && (
            <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
              <div className="flex items-center justify-between pb-3 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
                <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
                  Current Streaks
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveRoute('streaks')}
                  className="text-xs font-medium text-[#493B54] dark:text-[#BCA9DC] hover:underline"
                >
                  View all
                </button>
              </div>
              {habitStatsList.length === 0 ? (
                <p className="py-6 text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">
                  Streaks appear once you track active habits.
                </p>
              ) : (
                <ul className="divide-y divide-[#493B54]/8 dark:divide-[#BCA9DC]/10 mt-1">
                  {habitStatsList.slice(0, 5).map(({ habit, stats }) => (
                    <li key={habit.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#302B34] dark:text-[#FFF9F0] truncate">
                          {habit.name}
                        </div>
                        <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70 font-mono tabular-nums">
                          Best {stats.longestStreak} · {stats.monthlyConsistency}% 30d
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums text-[#493B54] dark:text-[#BCA9DC] shrink-0">
                        <Flame className="h-4 w-4 text-[#A5809F] dark:text-[#F3DCE8]" />
                        {stats.currentStreak}
                        <span className="text-xs font-normal text-[#493B54]/60 dark:text-[#BCA9DC]/60">
                          {habit.schedule.type === 'times_per_week' ? 'wk' : 'd'}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {widgets.showGoals && (
            <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
              <div className="flex items-center justify-between pb-3 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
                <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
                  Active Goals
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveRoute('goals')}
                  className="text-xs font-medium text-[#493B54] dark:text-[#BCA9DC] hover:underline"
                >
                  Open Studio
                </button>
              </div>
              {activeGoals.length === 0 ? (
                <p className="py-6 text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">
                  No active goals yet. Set a measurable goal to track milestones.
                </p>
              ) : (
                <div className="mt-3 space-y-4">
                  {activeGoals.slice(0, 3).map(({ goal, progress }) => (
                    <div key={goal.id}>
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="font-medium text-[#302B34] dark:text-[#FFF9F0] truncate">
                          {goal.title}
                        </span>
                        <span className="font-mono text-xs font-semibold tabular-nums text-[#493B54] dark:text-[#BCA9DC] shrink-0">
                          {progress.percentage}%
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70 flex items-center gap-1.5">
                        <span>{goal.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>Due {formatDisplayDate(goal.deadline, store.settings.dateFormat)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {goal.measurementMode === 'target'
                            ? `${goal.currentValue}/${goal.targetValue} ${goal.unit}`
                            : `${progress.completedMilestones}/${progress.totalMilestones} milestones`}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full rounded-full bg-[#F3DCE8] dark:bg-[#383044] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#493B54] dark:bg-[#BCA9DC]"
                          style={{ width: `${progress.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {widgets.showMonthlyStats && (
            <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
              <div className="flex items-center justify-between pb-3 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
                <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
                  30-Day Snapshot
                </h3>
                <span className="text-xs font-mono tabular-nums text-[#493B54]/65 dark:text-[#BCA9DC]/70">
                  {addDays(todayKey, -29)} → {todayKey}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="py-2">
                  <div className="font-mono text-xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
                    {monthlySummary.completed}
                  </div>
                  <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70 mt-0.5">
                    Completed
                  </div>
                </div>
                <div className="py-2 border-x border-[#493B54]/10 dark:border-[#BCA9DC]/12">
                  <div className="font-mono text-xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
                    {monthlySummary.pct}%
                  </div>
                  <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70 mt-0.5">
                    30d Rate
                  </div>
                </div>
                <div className="py-2">
                  <div className="font-mono text-xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
                    {activeHabits.length}
                  </div>
                  <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70 mt-0.5">
                    Active Habits
                  </div>
                </div>
              </div>
            </section>
          )}

          {widgets.showRecentActivity && (
            <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
              <div className="flex items-center justify-between pb-3 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
                <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
                  Recent Activity
                </h3>
                <Target className="h-4 w-4 text-[#493B54]/50 dark:text-[#BCA9DC]/60" />
              </div>
              {store.activities.length === 0 ? (
                <p className="py-5 text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">
                  Your recent check-ins, focus sessions, and reflections will appear here.
                </p>
              ) : (
                <ul className="divide-y divide-[#493B54]/8 dark:divide-[#BCA9DC]/10 mt-1">
                  {store.activities.slice(0, 5).map((act) => (
                    <li key={act.id} className="py-2.5">
                      <div className="text-sm text-[#302B34] dark:text-[#FFF9F0] font-medium">
                        {act.title}
                      </div>
                      <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70 mt-0.5">
                        {act.detail}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
