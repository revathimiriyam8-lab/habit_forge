import React, { useEffect, useMemo, useState } from 'react';
import { useHabitForge } from '../context/HabitForgeContext.tsx';
import {
  calculateGoalProgress,
  computeAnalytics,
  type AnalyticsBundle,
} from '../engine/habitEngine.ts';
import { habitForgeApi } from '../api/habitforgeApi.ts';

export const AnalyticsView: React.FC = () => {
  const { store, todayKey } = useHabitForge();
  const [rangeDays, setRangeDays] = useState<14 | 30 | 60>(30);
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);
  const [serverAnalytics, setServerAnalytics] = useState<AnalyticsBundle | null>(null);

  const localAnalytics = useMemo(
    () =>
      computeAnalytics(
        store.habits,
        store.logs,
        todayKey,
        store.settings.weekStart,
        rangeDays
      ),
    [store.habits, store.logs, todayKey, store.settings.weekStart, rangeDays]
  );

  useEffect(() => {
    let active = true;
    habitForgeApi
      .getAnalytics(rangeDays, todayKey)
      .then((data) => {
        if (active && Array.isArray(data.dailySeries)) {
          setServerAnalytics(data);
        }
      })
      .catch(() => {
        // Offline fallback uses deterministic localAnalytics
      });
    return () => {
      active = false;
    };
  }, [rangeDays, todayKey, store.habits.length, store.logs.length, store.settings.weekStart]);

  const analytics = serverAnalytics ?? localAnalytics;

  const goalStats = useMemo(
    () =>
      store.goals
        .filter((g) => g.status !== 'archived')
        .map((goal) => ({ goal, progress: calculateGoalProgress(goal) })),
    [store.goals]
  );

  // SVG Daily Trend Area/Line Chart Geometry
  const chartW = 760;
  const chartH = 220;
  const padL = 36;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const dailyPoints = useMemo(() => {
    const n = analytics.dailySeries.length;
    if (n === 0) return [];
    return analytics.dailySeries.map((pt, i) => {
      const x = padL + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW);
      const y = padT + innerH - (pt.percentage / 100) * innerH;
      return { ...pt, x, y };
    });
  }, [analytics.dailySeries, innerW, innerH]);

  const linePath = useMemo(() => {
    if (dailyPoints.length === 0) return '';
    return dailyPoints
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
  }, [dailyPoints]);

  const areaPath = useMemo(() => {
    if (dailyPoints.length === 0) return '';
    const first = dailyPoints[0];
    const last = dailyPoints[dailyPoints.length - 1];
    const baselineY = padT + innerH;
    return `${linePath} L ${last.x.toFixed(1)} ${baselineY} L ${first.x.toFixed(1)} ${baselineY} Z`;
  }, [dailyPoints, linePath, innerH]);

  const activeHover =
    hoveredDayIdx !== null && dailyPoints[hoveredDayIdx] ? dailyPoints[hoveredDayIdx] : null;

  return (
    <div className="space-y-6">
      {/* Top KPI Summary Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-5">
          <div className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">
            Composite Consistency
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
            {analytics.overallConsistency}
            <span className="text-base font-normal opacity-60">/100</span>
          </div>
        </div>
        <div className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-5">
          <div className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">
            Total Completions
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
            {analytics.totalCompletionsAllTime}
          </div>
        </div>
        <div className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-5">
          <div className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">
            Longest Streak Recorded
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
            {analytics.bestStreakOverall}
          </div>
        </div>
        <div className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-5">
          <div className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">
            Active Tracking Days
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
            {analytics.activeDaysCount}
          </div>
        </div>
      </section>

      {/* Primary Interactive Daily Completion Trend (SVG) */}
      <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
          <div>
            <h2 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
              Daily Completion Trend
            </h2>
            <p className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75 mt-0.5">
              {activeHover
                ? `${activeHover.label} (${activeHover.date}): ${activeHover.percentage}% · ${activeHover.completed}/${activeHover.scheduled} scheduled habits`
                : 'Hover any data point to inspect exact daily completions'}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#E9E1F5]/70 dark:bg-[#1C1821] rounded-lg w-fit">
            {([14, 30, 60] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setRangeDays(days)}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors ${
                  rangeDays === days
                    ? 'bg-white dark:bg-[#3A3045] text-[#302B34] dark:text-[#FFF9F0] shadow-xs'
                    : 'text-[#493B54]/75 dark:text-[#BCA9DC]/75'
                }`}
              >
                {days}d
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full h-auto min-w-[540px]"
            onMouseLeave={() => setHoveredDayIdx(null)}
          >
            <defs>
              <linearGradient id="hfAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#BCA9DC" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#E9E1F5" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Horizontal Grid Lines */}
            {[0, 25, 50, 75, 100].map((val) => {
              const y = padT + innerH - (val / 100) * innerH;
              return (
                <g key={val}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={chartW - padR}
                    y2={y}
                    stroke="currentColor"
                    className="text-[#493B54]/10 dark:text-[#BCA9DC]/12"
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 8}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-[#493B54]/60 dark:fill-[#BCA9DC]/65 text-[10px] font-mono"
                  >
                    {val}%
                  </text>
                </g>
              );
            })}

            {/* Area & Line */}
            {areaPath && <path d={areaPath} fill="url(#hfAreaGrad)" />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="currentColor"
                className="text-[#493B54] dark:text-[#BCA9DC]"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Interactive Hover Targets & X-Axis Labels */}
            {dailyPoints.map((pt, idx) => {
              const showLabel =
                idx === 0 ||
                idx === dailyPoints.length - 1 ||
                idx % Math.max(1, Math.floor(dailyPoints.length / 6)) === 0;
              const isHovered = hoveredDayIdx === idx;
              return (
                <g key={pt.date}>
                  {showLabel && (
                    <text
                      x={pt.x}
                      y={chartH - 6}
                      textAnchor="middle"
                      className="fill-[#493B54]/65 dark:fill-[#BCA9DC]/65 text-[10px] font-mono"
                    >
                      {pt.label}
                    </text>
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHovered ? 5 : 2.6}
                    className={
                      isHovered
                        ? 'fill-[#493B54] dark:fill-[#FFF9F0] stroke-[#E9E1F5] stroke-2'
                        : 'fill-[#493B54] dark:fill-[#BCA9DC]'
                    }
                  />
                  <rect
                    x={pt.x - innerW / Math.max(1, dailyPoints.length * 2)}
                    y={padT}
                    width={innerW / Math.max(1, dailyPoints.length)}
                    height={innerH}
                    fill="transparent"
                    onMouseEnter={() => setHoveredDayIdx(idx)}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {/* Weekly Consistency + Monthly Performance Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
            Weekly Consistency (8 Weeks)
          </h3>
          <p className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75 mt-0.5 mb-5">
            Percentage of scheduled habits completed each week
          </p>
          <div className="grid grid-cols-8 gap-2 items-end h-44">
            {analytics.weeklySeries.map((wk) => (
              <div key={wk.weekStart} className="flex flex-col items-center gap-1.5 h-full justify-end">
                <span className="text-[10px] font-mono tabular-nums text-[#493B54]/75 dark:text-[#BCA9DC]/80">
                  {wk.percentage}%
                </span>
                <div className="w-full max-w-[30px] h-28 rounded-lg bg-[#E9E1F5]/75 dark:bg-[#352C40] flex items-end overflow-hidden">
                  <div
                    className="w-full rounded-t-md bg-[#493B54] dark:bg-[#BCA9DC]"
                    style={{ height: `${Math.max(4, wk.percentage)}%` }}
                  />
                </div>
                <span className="text-[10px] text-[#493B54]/65 dark:text-[#BCA9DC]/65 whitespace-nowrap">
                  {wk.label}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
            Monthly Performance (6 Months)
          </h3>
          <p className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75 mt-0.5 mb-5">
            Long-horizon monthly completion rate
          </p>
          <div className="grid grid-cols-6 gap-3 items-end h-44">
            {analytics.monthlySeries.map((mo) => (
              <div key={mo.monthKey} className="flex flex-col items-center gap-1.5 h-full justify-end">
                <span className="text-[10px] font-mono tabular-nums text-[#493B54]/75 dark:text-[#BCA9DC]/80">
                  {mo.percentage}%
                </span>
                <div className="w-full max-w-[40px] h-28 rounded-lg bg-[#F3DCE8]/80 dark:bg-[#3A2C3B] flex items-end overflow-hidden">
                  <div
                    className="w-full rounded-t-md bg-[#7D6891] dark:bg-[#D6B7D9]"
                    style={{ height: `${Math.max(4, mo.percentage)}%` }}
                  />
                </div>
                <span className="text-[10px] text-[#493B54]/65 dark:text-[#BCA9DC]/65 whitespace-nowrap">
                  {mo.label}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Habit Comparisons + Category Statistics & Goal Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
            Habit-by-Habit Comparison (30d Consistency)
          </h3>
          <p className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75 mt-0.5 mb-4">
            Ranked by deterministic consistency score
          </p>

          {analytics.habitComparisons.length === 0 ? (
            <p className="py-8 text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">
              No active habits to compare.
            </p>
          ) : (
            <div className="space-y-4">
              {analytics.habitComparisons.map(({ habit, stats }) => (
                <div key={habit.id}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="font-medium text-[#302B34] dark:text-[#FFF9F0] truncate pr-3">
                      {habit.name}{' '}
                      <span className="text-xs font-normal text-[#493B54]/65 dark:text-[#BCA9DC]/70">
                        · {habit.category}
                      </span>
                    </span>
                    <span className="font-mono text-xs tabular-nums text-[#493B54] dark:text-[#BCA9DC] shrink-0">
                      {stats.monthlyConsistency}% 30d · {stats.totalCompletions} total
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#E9E1F5] dark:bg-[#383044] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${stats.monthlyConsistency}%`,
                        backgroundColor: habit.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
            <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0] mb-4">
              Category Statistics
            </h3>
            {analytics.categoryStats.length === 0 ? (
              <p className="text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">No category data yet.</p>
            ) : (
              <ul className="divide-y divide-[#493B54]/10 dark:divide-[#BCA9DC]/12">
                {analytics.categoryStats.map((cat) => (
                  <li key={cat.category} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-[#302B34] dark:text-[#FFF9F0]">
                        {cat.category}
                      </div>
                      <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70 font-mono tabular-nums">
                        {cat.habitCount} habit{cat.habitCount === 1 ? '' : 's'} · {cat.totalCompletions} completions
                      </div>
                    </div>
                    <span className="font-mono text-sm font-semibold tabular-nums text-[#493B54] dark:text-[#BCA9DC]">
                      {cat.averageCompletion}%
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
            <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0] mb-4">
              Goal Progress Overview
            </h3>
            {goalStats.length === 0 ? (
              <p className="text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">No active goals tracked.</p>
            ) : (
              <div className="space-y-3.5">
                {goalStats.map(({ goal, progress }) => (
                  <div key={goal.id}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-[#302B34] dark:text-[#FFF9F0] truncate pr-2">
                        {goal.title}
                      </span>
                      <span className="font-mono tabular-nums text-[#493B54] dark:text-[#BCA9DC]">
                        {progress.percentage}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#F3DCE8] dark:bg-[#383044] overflow-hidden">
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
        </div>
      </div>
    </div>
  );
};
