import React, { useMemo, useState } from 'react';
import { Flame } from 'lucide-react';
import { useHabitForge } from '../context/HabitForgeContext.tsx';
import { calculateHabitStats, formatDisplayDate } from '../engine/habitEngine.ts';

export const StreakTrackerView: React.FC = () => {
  const { store, todayKey, setActiveRoute } = useHabitForge();
  const [sortBy, setSortBy] = useState<'current' | 'longest' | 'rate' | 'consistency'>('current');

  const rows = useMemo(() => {
    const active = store.habits.filter((h) => !h.archived);
    const computed = active.map((habit) => ({
      habit,
      stats: calculateHabitStats(habit, store.logs, todayKey, store.settings.weekStart),
    }));

    return computed.sort((a, b) => {
      switch (sortBy) {
        case 'longest':
          return b.stats.longestStreak - a.stats.longestStreak;
        case 'rate':
          return b.stats.completionRate - a.stats.completionRate;
        case 'consistency':
          return b.stats.consistencyScore - a.stats.consistencyScore;
        case 'current':
        default:
          return b.stats.currentStreak - a.stats.currentStreak;
      }
    });
  }, [store.habits, store.logs, store.settings.weekStart, todayKey, sortBy]);

  const summary = useMemo(() => {
    if (rows.length === 0) {
      return { bestCurrent: 0, bestLongest: 0, totalCompletions: 0, avgMonthly: 0 };
    }
    return {
      bestCurrent: Math.max(...rows.map((r) => r.stats.currentStreak)),
      bestLongest: Math.max(...rows.map((r) => r.stats.longestStreak)),
      totalCompletions: rows.reduce((s, r) => s + r.stats.totalCompletions, 0),
      avgMonthly: Math.round(
        rows.reduce((s, r) => s + r.stats.monthlyConsistency, 0) / rows.length
      ),
    };
  }, [rows]);

  return (
    <div className="space-y-6">
      {/* Top KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-5">
          <div className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">Highest Active Streak</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
            {summary.bestCurrent}
          </div>
        </div>
        <div className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-5">
          <div className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">All-Time Longest Streak</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
            {summary.bestLongest}
          </div>
        </div>
        <div className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-5">
          <div className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">Total Completions</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
            {summary.totalCompletions}
          </div>
        </div>
        <div className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-5">
          <div className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">Average 30d Consistency</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
            {summary.avgMonthly}%
          </div>
        </div>
      </section>

      {/* Streak Table */}
      <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
          <div>
            <h2 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
              Habit Streak & Consistency Ledger
            </h2>
            <p className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75 mt-0.5">
              Scheduled rest days are honored automatically and never break streaks or count as missed.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#E9E1F5]/70 dark:bg-[#1C1821] rounded-lg w-fit">
            {(
              [
                ['current', 'Current'],
                ['longest', 'Longest'],
                ['rate', 'All-Time %'],
                ['consistency', 'Score'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSortBy(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  sortBy === key
                    ? 'bg-white dark:bg-[#3A3045] text-[#302B34] dark:text-[#FFF9F0] shadow-xs'
                    : 'text-[#493B54]/75 dark:text-[#BCA9DC]/75'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">
              No active habits to analyze yet.
            </p>
            <button
              type="button"
              onClick={() => setActiveRoute('builder')}
              className="mt-3 px-4 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821]"
            >
              Add a Habit
            </button>
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12 text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">
                  <th className="py-3 pr-4 font-medium">Habit</th>
                  <th className="py-3 px-3 font-medium text-right">Current</th>
                  <th className="py-3 px-3 font-medium text-right">Longest</th>
                  <th className="py-3 px-3 font-medium text-right">Total</th>
                  <th className="py-3 px-3 font-medium text-right">All-Time %</th>
                  <th className="py-3 px-3 font-medium text-right">7d</th>
                  <th className="py-3 px-3 font-medium text-right">30d</th>
                  <th className="py-3 pl-3 font-medium text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#493B54]/8 dark:divide-[#BCA9DC]/10 text-sm">
                {rows.map(({ habit, stats }) => {
                  const unit = habit.schedule.type === 'times_per_week' ? 'wk' : 'd';
                  return (
                    <tr
                      key={habit.id}
                      className="hover:bg-[#FFF9F0]/80 dark:hover:bg-[#2F2838]/60 transition-colors"
                    >
                      <td className="py-3.5 pr-4">
                        <div className="font-medium text-[#302B34] dark:text-[#FFF9F0]">
                          {habit.name}
                        </div>
                        <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70">
                          {habit.category} · Last done:{' '}
                          {stats.lastCompletedDate
                            ? formatDisplayDate(stats.lastCompletedDate, store.settings.dateFormat)
                            : 'Never'}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-[#493B54] dark:text-[#BCA9DC]">
                        <span className="inline-flex items-center justify-end gap-1">
                          <Flame className="h-3.5 w-3.5 text-[#A5809F] dark:text-[#F3DCE8]" />
                          {stats.currentStreak}
                          {unit}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#302B34] dark:text-[#E9E1F5]">
                        {stats.longestStreak}
                        {unit}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#302B34] dark:text-[#E9E1F5]">
                        {stats.totalCompletions}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#302B34] dark:text-[#E9E1F5]">
                        {stats.completionRate}%
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#302B34] dark:text-[#E9E1F5]">
                        {stats.weeklyConsistency}%
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#302B34] dark:text-[#E9E1F5]">
                        {stats.monthlyConsistency}%
                      </td>
                      <td className="py-3.5 pl-3 text-right font-mono tabular-nums font-semibold text-[#493B54] dark:text-[#FFF9F0]">
                        {stats.consistencyScore}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
