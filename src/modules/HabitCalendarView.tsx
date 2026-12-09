import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { useHabitForge } from '../context/HabitForgeContext.tsx';
import {
  addDays,
  buildLogIndex,
  calculateDailySummary,
  formatDisplayDate,
  formatShortWeekday,
  getDayOfWeek,
  getMonthDates,
  getWeekDates,
  isHabitCompletedOnDate,
  isHabitScheduledOnDate,
  parseDateKey,
} from '../engine/habitEngine.ts';

export const HabitCalendarView: React.FC = () => {
  const {
    store,
    todayKey,
    selectedDate,
    setSelectedDate,
    toggleHabitCompletion,
  } = useHabitForge();

  const todayDt = parseDateKey(todayKey);
  const [viewYear, setViewYear] = useState<number>(todayDt.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(todayDt.getMonth());
  const [calendarScope, setCalendarScope] = useState<'monthly' | 'weekly'>('monthly');
  const [habitFilterId, setHabitFilterId] = useState<string>('all');

  const activeHabits = useMemo(
    () => store.habits.filter((h) => !h.archived),
    [store.habits]
  );
  const logIndex = useMemo(() => buildLogIndex(store.logs), [store.logs]);
  const selectedHabit = activeHabits.find((h) => h.id === habitFilterId) ?? null;

  const weekdayOrder = useMemo(() => {
    return store.settings.weekStart === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
  }, [store.settings.weekStart]);

  const monthCells = useMemo(() => {
    const dates = getMonthDates(viewYear, viewMonth);
    const firstDow = getDayOfWeek(dates[0]);
    const leadBlanks = (firstDow - store.settings.weekStart + 7) % 7;
    return [
      ...Array.from({ length: leadBlanks }, () => null),
      ...dates,
    ];
  }, [viewYear, viewMonth, store.settings.weekStart]);

  const weekDates = useMemo(
    () => getWeekDates(selectedDate, store.settings.weekStart),
    [selectedDate, store.settings.weekStart]
  );

  // 84-day (12-week) completion heatmap
  const heatmapDates = useMemo(() => {
    return Array.from({ length: 84 }, (_, idx) => addDays(todayKey, -(83 - idx)));
  }, [todayKey]);

  const getCellMetrics = (dateKey: string) => {
    const isFuture = dateKey > todayKey;
    if (selectedHabit) {
      const scheduled = isHabitScheduledOnDate(selectedHabit, dateKey);
      const log = logIndex.get(`${selectedHabit.id}::${dateKey}`);
      const done = isHabitCompletedOnDate(selectedHabit, log);
      const missed = !isFuture && dateKey < todayKey && scheduled && !done;
      const pct = done ? 100 : log && log.value > 0 ? Math.round((log.value / selectedHabit.targetValue) * 100) : 0;
      return { scheduled, done, missed, restDay: !scheduled && dateKey >= selectedHabit.startDate, pct, isFuture };
    }
    const summary = calculateDailySummary(activeHabits, store.logs, dateKey);
    const missed = !isFuture && dateKey < todayKey && summary.scheduledCount > 0 && summary.completedCount === 0;
    return {
      scheduled: summary.scheduledCount > 0,
      done: summary.scheduledCount > 0 && summary.completedCount === summary.scheduledCount,
      missed,
      restDay: summary.scheduledCount === 0,
      pct: summary.completionPercentage,
      completedCount: summary.completedCount,
      scheduledCount: summary.scheduledCount,
      isFuture,
    };
  };

  const getIntensityClass = (pct: number, missed: boolean, isFuture: boolean, restDay: boolean) => {
    if (isFuture) return 'bg-transparent text-[#302B34]/35 dark:text-[#E9E1F5]/30 border-dashed border-[#493B54]/12 dark:border-[#BCA9DC]/12';
    if (restDay) return 'bg-[#FFF9F0] dark:bg-[#1E1A24] text-[#493B54]/50 dark:text-[#BCA9DC]/45 border-[#493B54]/8 dark:border-[#BCA9DC]/10';
    if (missed) return 'bg-[#F3DCE8]/85 dark:bg-[#492A37]/70 text-[#6F2D45] dark:text-[#F5C5D6] border-[#C985A2]/40 dark:border-[#A85F7D]/40';
    if (pct >= 100) return 'bg-[#493B54] dark:bg-[#BCA9DC] text-[#FFF9F0] dark:text-[#1C1821] border-[#493B54] dark:border-[#BCA9DC]';
    if (pct >= 65) return 'bg-[#8E74A8] dark:bg-[#8A71AD] text-[#FFF9F0] border-[#8E74A8]';
    if (pct >= 30) return 'bg-[#BCA9DC] dark:bg-[#5B4970] text-[#302B34] dark:text-[#FFF9F0] border-[#BCA9DC]/80';
    if (pct > 0) return 'bg-[#E9E1F5] dark:bg-[#3A3045] text-[#493B54] dark:text-[#E9E1F5] border-[#493B54]/15';
    return 'bg-white dark:bg-[#25202C] text-[#302B34] dark:text-[#E9E1F5] border-[#493B54]/12 dark:border-[#BCA9DC]/15';
  };

  const monthTitle = new Date(viewYear, viewMonth, 1).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const inspectedHabits = useMemo(() => {
    const list = selectedHabit ? [selectedHabit] : activeHabits;
    return list.filter((h) => h.startDate <= selectedDate);
  }, [selectedHabit, activeHabits, selectedDate]);

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-[#E9E1F5]/70 dark:bg-[#1C1821] rounded-lg">
            <button
              type="button"
              onClick={() => setCalendarScope('monthly')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                calendarScope === 'monthly'
                  ? 'bg-white dark:bg-[#3A3045] text-[#302B34] dark:text-[#FFF9F0] shadow-xs'
                  : 'text-[#493B54]/75 dark:text-[#BCA9DC]/75'
              }`}
            >
              Monthly View
            </button>
            <button
              type="button"
              onClick={() => setCalendarScope('weekly')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                calendarScope === 'weekly'
                  ? 'bg-white dark:bg-[#3A3045] text-[#302B34] dark:text-[#FFF9F0] shadow-xs'
                  : 'text-[#493B54]/75 dark:text-[#BCA9DC]/75'
              }`}
            >
              Weekly Overview
            </button>
          </div>

          <select
            value={habitFilterId}
            onChange={(e) => setHabitFilterId(e.target.value)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-[#493B54]/15 dark:border-[#BCA9DC]/20 bg-[#FFF9F0] dark:bg-[#1C1821] text-[#302B34] dark:text-[#FFF9F0]"
            aria-label="Filter calendar by habit"
          >
            <option value="all">All Active Habits</option>
            {activeHabits.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              calendarScope === 'monthly'
                ? shiftMonth(-1)
                : setSelectedDate(addDays(selectedDate, -7))
            }
            className="p-2 rounded-lg border border-[#493B54]/15 dark:border-[#BCA9DC]/20 text-[#493B54] dark:text-[#E9E1F5] hover:bg-[#E9E1F5]/60 dark:hover:bg-[#352C40]"
            aria-label="Previous period"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="font-display text-sm font-semibold min-w-[140px] text-center text-[#302B34] dark:text-[#FFF9F0]">
            {calendarScope === 'monthly'
              ? monthTitle
              : `${weekDates[0]} → ${weekDates[6]}`}
          </span>
          <button
            type="button"
            onClick={() =>
              calendarScope === 'monthly'
                ? shiftMonth(1)
                : setSelectedDate(addDays(selectedDate, 7))
            }
            className="p-2 rounded-lg border border-[#493B54]/15 dark:border-[#BCA9DC]/20 text-[#493B54] dark:text-[#E9E1F5] hover:bg-[#E9E1F5]/60 dark:hover:bg-[#352C40]"
            aria-label="Next period"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* Main Split: Calendar Grid + Selected Day Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
          <div className="grid grid-cols-7 gap-2 mb-3">
            {weekdayOrder.map((d) => (
              <div
                key={d}
                className="text-center text-xs font-medium text-[#493B54]/65 dark:text-[#BCA9DC]/70"
              >
                {formatShortWeekday(d)}
              </div>
            ))}
          </div>

          {calendarScope === 'monthly' ? (
            <div className="grid grid-cols-7 gap-2">
              {monthCells.map((dk, idx) => {
                if (!dk) return <div key={`blank-${idx}`} className="h-16 sm:h-20" />;
                const m = getCellMetrics(dk);
                const isSelected = dk === selectedDate;
                const isToday = dk === todayKey;
                const dayNum = Number(dk.slice(8, 10));

                return (
                  <button
                    key={dk}
                    type="button"
                    disabled={m.isFuture}
                    onClick={() => setSelectedDate(dk)}
                    className={`h-16 sm:h-20 rounded-xl border p-2 flex flex-col justify-between text-left transition-all ${getIntensityClass(
                      m.pct,
                      m.missed,
                      m.isFuture,
                      m.restDay
                    )} ${
                      isSelected
                        ? 'ring-2 ring-[#493B54] dark:ring-[#FFF9F0] ring-offset-2 ring-offset-white dark:ring-offset-[#25202C]'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-mono text-xs font-semibold tabular-nums">
                        {dayNum}
                      </span>
                      {isToday && (
                        <span className="text-[10px] font-medium opacity-80">Today</span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums opacity-85 truncate">
                      {m.isFuture
                        ? ''
                        : m.restDay
                        ? 'Rest'
                        : m.missed
                        ? 'Missed'
                        : `${m.pct}%`}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-2">
              {weekDates.map((dk) => {
                const m = getCellMetrics(dk);
                const isSelected = dk === selectedDate;
                return (
                  <button
                    key={dk}
                    type="button"
                    disabled={m.isFuture}
                    onClick={() => setSelectedDate(dk)}
                    className={`min-h-[140px] rounded-xl border p-3 flex flex-col justify-between text-left transition-all ${getIntensityClass(
                      m.pct,
                      m.missed,
                      m.isFuture,
                      m.restDay
                    )} ${
                      isSelected
                        ? 'ring-2 ring-[#493B54] dark:ring-[#FFF9F0] ring-offset-2 ring-offset-white dark:ring-offset-[#25202C]'
                        : ''
                    }`}
                  >
                    <div>
                      <div className="font-mono text-sm font-semibold tabular-nums">
                        {dk.slice(5)}
                      </div>
                      <div className="text-xs opacity-75 mt-1">
                        {m.isFuture
                          ? 'Upcoming'
                          : m.restDay
                          ? 'Rest Day'
                          : m.missed
                          ? 'Missed'
                          : m.done
                          ? 'Complete'
                          : 'Partial'}
                      </div>
                    </div>
                    <div className="font-mono text-lg font-semibold tabular-nums">
                      {m.isFuture || m.restDay ? '—' : `${m.pct}%`}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Legend */}
          <div className="mt-5 pt-4 border-t border-[#493B54]/10 dark:border-[#BCA9DC]/12 flex items-center justify-between flex-wrap gap-3 text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-[#493B54] dark:bg-[#BCA9DC]" /> 100% Complete
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-[#BCA9DC] dark:bg-[#5B4970]" /> Partial
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-[#F3DCE8] dark:bg-[#492A37] border border-[#C985A2]/40" /> Missed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-[#FFF9F0] dark:bg-[#1E1A24] border border-[#493B54]/15" /> Rest Day
              </span>
            </div>
            <span>Click any past or current date to inspect or log.</span>
          </div>
        </section>

        {/* Right: Selected Day Inspector */}
        <section className="lg:col-span-4 bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
          <div className="pb-4 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
            <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70">Selected Date</div>
            <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0] mt-0.5">
              {formatDisplayDate(selectedDate, store.settings.dateFormat)}
            </h3>
          </div>

          {inspectedHabits.length === 0 ? (
            <p className="py-8 text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">
              No habits started on or before this date.
            </p>
          ) : (
            <ul className="divide-y divide-[#493B54]/8 dark:divide-[#BCA9DC]/10 mt-1">
              {inspectedHabits.map((h) => {
                const scheduled = isHabitScheduledOnDate(h, selectedDate);
                const log = logIndex.get(`${h.id}::${selectedDate}`);
                const done = isHabitCompletedOnDate(h, log);
                return (
                  <li key={h.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#302B34] dark:text-[#FFF9F0] truncate">
                        {h.name}
                      </div>
                      <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70">
                        {!scheduled
                          ? 'Scheduled rest day'
                          : done
                          ? h.trackingType === 'boolean'
                            ? 'Completed'
                            : `${log?.value ?? h.targetValue}/${h.targetValue} ${h.unit}`
                          : selectedDate < todayKey
                          ? 'Missed'
                          : 'Pending'}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={selectedDate > todayKey}
                      onClick={() => toggleHabitCompletion(h.id, selectedDate)}
                      aria-label={`Toggle ${h.name} on ${selectedDate}`}
                      className={`h-6 w-6 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        done
                          ? 'bg-[#493B54] border-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:border-[#BCA9DC] dark:text-[#1C1821]'
                          : 'border-[#493B54]/30 dark:border-[#BCA9DC]/35 hover:border-[#493B54]'
                      }`}
                    >
                      {done && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* 12-Week Completion Heatmap */}
      <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
          <div>
            <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
              12-Week Consistency Heatmap
            </h3>
            <p className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75 mt-0.5">
              {selectedHabit ? `Showing ${selectedHabit.name}` : 'Aggregate daily completion across all active habits'}
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#493B54]/65 dark:text-[#BCA9DC]/70">
            Last 84 days
          </span>
        </div>

        <div className="mt-5 overflow-x-auto pb-1">
          <div className="grid grid-flow-col grid-rows-7 gap-1.5 min-w-[640px]">
            {heatmapDates.map((dk) => {
              const m = getCellMetrics(dk);
              const colorClass = m.restDay
                ? 'bg-[#FFF9F0] dark:bg-[#1E1A24] border border-[#493B54]/10 dark:border-[#BCA9DC]/10'
                : m.missed
                ? 'bg-[#F3DCE8] dark:bg-[#492A37]'
                : m.pct >= 90
                ? 'bg-[#493B54] dark:bg-[#BCA9DC]'
                : m.pct >= 60
                ? 'bg-[#8E74A8] dark:bg-[#8A71AD]'
                : m.pct > 0
                ? 'bg-[#BCA9DC] dark:bg-[#5B4970]'
                : 'bg-[#E9E1F5]/75 dark:bg-[#31293B]';

              return (
                <button
                  key={dk}
                  type="button"
                  onClick={() => setSelectedDate(dk)}
                  title={`${dk}: ${m.restDay ? 'Rest day' : `${m.pct}%`}`}
                  className={`h-5 w-5 rounded-[4px] transition-transform hover:scale-110 ${colorClass} ${
                    dk === selectedDate ? 'ring-2 ring-[#302B34] dark:ring-[#FFF9F0]' : ''
                  }`}
                />
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
