import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Minus, Plus, RotateCcw } from 'lucide-react';
import { useHabitForge } from '../context/HabitForgeContext.tsx';
import {
  addDays,
  buildLogIndex,
  calculateDailySummary,
  formatDisplayDate,
  getLogProgressRatio,
  isHabitCompletedOnDate,
  isHabitScheduledOnDate,
} from '../engine/habitEngine.ts';

export const DailyTrackerView: React.FC = () => {
  const {
    store,
    todayKey,
    selectedDate,
    setSelectedDate,
    toggleHabitCompletion,
    upsertHabitLog,
    setActiveRoute,
  } = useHabitForge();

  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [showUnscheduled, setShowUnscheduled] = useState<boolean>(false);
  const [expandedNoteId, setExpandedNoteId] = useState<string | null>(null);

  const logIndex = useMemo(() => buildLogIndex(store.logs), [store.logs]);

  const activeHabits = useMemo(
    () => store.habits.filter((h) => !h.archived && h.startDate <= selectedDate),
    [store.habits, selectedDate]
  );

  const dailySummary = useMemo(
    () => calculateDailySummary(store.habits, store.logs, selectedDate),
    [store.habits, store.logs, selectedDate]
  );

  const visibleHabits = useMemo(() => {
    return activeHabits.filter((h) => {
      if (categoryFilter !== 'All' && h.category !== categoryFilter) return false;
      if (!showUnscheduled && !isHabitScheduledOnDate(h, selectedDate)) return false;
      return true;
    });
  }, [activeHabits, categoryFilter, showUnscheduled, selectedDate]);

  const categories = ['All', ...Array.from(new Set(activeHabits.map((h) => h.category)))];

  return (
    <div className="space-y-6">
      {/* Date Navigation Bar & Daily Completion Meter */}
      <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="inline-flex items-center rounded-lg border border-[#493B54]/15 dark:border-[#BCA9DC]/20 bg-[#FFF9F0] dark:bg-[#1C1821]">
            <button
              type="button"
              onClick={() => setSelectedDate(addDays(selectedDate, -1))}
              className="p-2.5 text-[#493B54] dark:text-[#E9E1F5] hover:bg-[#E9E1F5]/70 dark:hover:bg-[#352C40] rounded-l-lg transition-colors"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              max={todayKey}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="bg-transparent px-3 py-2 text-sm font-mono tabular-nums text-[#302B34] dark:text-[#FFF9F0] focus:outline-none"
            />
            <button
              type="button"
              disabled={selectedDate >= todayKey}
              onClick={() => setSelectedDate(addDays(selectedDate, 1))}
              className="p-2.5 text-[#493B54] dark:text-[#E9E1F5] hover:bg-[#E9E1F5]/70 dark:hover:bg-[#352C40] disabled:opacity-35 rounded-r-lg transition-colors"
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {selectedDate !== todayKey && (
            <button
              type="button"
              onClick={() => setSelectedDate(todayKey)}
              className="px-3 py-2 rounded-lg text-xs font-medium bg-[#E9E1F5] text-[#493B54] dark:bg-[#352C40] dark:text-[#E9E1F5] hover:opacity-90 whitespace-nowrap"
            >
              Jump to Today
            </button>
          )}

          <span className="text-sm text-[#493B54]/75 dark:text-[#BCA9DC]/80">
            {formatDisplayDate(selectedDate, store.settings.dateFormat)}
          </span>
        </div>

        <div className="flex items-center gap-5 min-w-[240px]">
          <div className="flex-1">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[#493B54]/75 dark:text-[#BCA9DC]/80">Daily Completion</span>
              <span className="font-mono font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
                {dailySummary.completionPercentage}% · {dailySummary.completedCount}/{dailySummary.scheduledCount}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#E9E1F5] dark:bg-[#383044] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#493B54] dark:bg-[#BCA9DC] transition-all duration-300"
                style={{ width: `${dailySummary.completionPercentage}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#E9E1F5]/65 dark:bg-[#25202C] rounded-lg overflow-x-auto">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === cat
                  ? 'bg-white dark:bg-[#3A3045] text-[#302B34] dark:text-[#FFF9F0] shadow-xs'
                  : 'text-[#493B54]/75 dark:text-[#BCA9DC]/75 hover:text-[#302B34] dark:hover:text-[#FFF9F0]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[#493B54]/80 dark:text-[#BCA9DC]/85 cursor-pointer select-none whitespace-nowrap">
          <input
            type="checkbox"
            checked={showUnscheduled}
            onChange={(e) => setShowUnscheduled(e.target.checked)}
            className="rounded border-[#493B54]/30 accent-[#493B54] dark:accent-[#BCA9DC]"
          />
          Show rest-day habits
        </label>
      </div>

      {/* Habit Check-in Rows */}
      {visibleHabits.length === 0 ? (
        <div className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-12 text-center">
          <p className="text-sm text-[#302B34]/75 dark:text-[#E9E1F5]/75">
            No habits match this date and filter.
          </p>
          <button
            type="button"
            onClick={() => setActiveRoute('builder')}
            className="mt-4 px-4 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821]"
          >
            Create Habit in Builder
          </button>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl divide-y divide-[#493B54]/10 dark:divide-[#BCA9DC]/12">
          {visibleHabits.map((habit) => {
            const scheduled = isHabitScheduledOnDate(habit, selectedDate);
            const log = logIndex.get(`${habit.id}::${selectedDate}`);
            const completed = isHabitCompletedOnDate(habit, log);
            const ratio = getLogProgressRatio(habit, log);
            const value = log?.value ?? 0;
            const noteOpen = expandedNoteId === habit.id;
            const stepSize = habit.targetValue >= 500 ? 500 : habit.targetValue >= 50 ? 10 : 1;

            return (
              <div key={habit.id} className="p-5 transition-colors">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleHabitCompletion(habit.id, selectedDate)}
                      aria-label={completed ? `Undo ${habit.name}` : `Complete ${habit.name}`}
                      className={`mt-0.5 h-6 w-6 rounded-md border flex items-center justify-center transition-colors shrink-0 ${
                        completed
                          ? 'bg-[#493B54] border-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:border-[#BCA9DC] dark:text-[#1C1821]'
                          : 'border-[#493B54]/35 dark:border-[#BCA9DC]/40 hover:border-[#493B54]'
                      }`}
                    >
                      {completed && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                    </button>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-base font-medium ${
                            completed
                              ? 'line-through text-[#302B34]/50 dark:text-[#E9E1F5]/50'
                              : 'text-[#302B34] dark:text-[#FFF9F0]'
                          }`}
                        >
                          {habit.name}
                        </span>
                        {!scheduled && (
                          <span className="text-xs text-[#493B54]/60 dark:text-[#BCA9DC]/65">
                            · Scheduled rest day
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75 flex items-center gap-1.5 flex-wrap">
                        <span>{habit.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {habit.trackingType === 'boolean'
                            ? 'Check-off'
                            : `Target: ${habit.targetValue} ${habit.unit}`}
                        </span>
                        {log?.note && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="italic truncate max-w-xs">“{log.note}”</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Controls: Quantity/Duration/Numeric Input + Complete/Undo + Note */}
                  <div className="flex items-center gap-2.5 flex-wrap md:flex-nowrap shrink-0">
                    {habit.trackingType !== 'boolean' && (
                      <div className="flex items-center gap-1.5 bg-[#FFF9F0] dark:bg-[#1C1821] border border-[#493B54]/15 dark:border-[#BCA9DC]/20 rounded-lg p-1">
                        <button
                          type="button"
                          onClick={() => {
                            const next = Math.max(0, value - stepSize);
                            upsertHabitLog(habit.id, selectedDate, {
                              value: next,
                              completed: next >= habit.targetValue,
                            });
                          }}
                          className="p-1.5 rounded-md text-[#493B54] dark:text-[#E9E1F5] hover:bg-[#E9E1F5] dark:hover:bg-[#352C40]"
                          aria-label={`Decrease ${habit.name}`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          value={value}
                          onChange={(e) => {
                            const next = Math.max(0, Number(e.target.value) || 0);
                            upsertHabitLog(habit.id, selectedDate, {
                              value: next,
                              completed: next >= habit.targetValue,
                            });
                          }}
                          className="w-16 text-center bg-transparent font-mono text-sm tabular-nums text-[#302B34] dark:text-[#FFF9F0] focus:outline-none"
                          aria-label={`${habit.name} value`}
                        />
                        <span className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70 pr-1">
                          / {habit.targetValue} {habit.unit}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const next = value + stepSize;
                            upsertHabitLog(habit.id, selectedDate, {
                              value: next,
                              completed: next >= habit.targetValue,
                            });
                          }}
                          className="p-1.5 rounded-md text-[#493B54] dark:text-[#E9E1F5] hover:bg-[#E9E1F5] dark:hover:bg-[#352C40]"
                          aria-label={`Increase ${habit.name}`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    {completed && (
                      <button
                        type="button"
                        onClick={() =>
                          upsertHabitLog(habit.id, selectedDate, { completed: false, value: 0 })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-medium text-[#493B54] dark:text-[#BCA9DC] hover:bg-[#E9E1F5]/70 dark:hover:bg-[#352C40] whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Undo
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setExpandedNoteId(noteOpen ? null : habit.id)}
                      className="px-3 py-2 rounded-lg text-xs font-medium border border-[#493B54]/15 dark:border-[#BCA9DC]/20 text-[#493B54] dark:text-[#E9E1F5] hover:bg-[#E9E1F5]/50 dark:hover:bg-[#352C40] whitespace-nowrap"
                    >
                      {log?.note ? 'Edit Note' : 'Add Note'}
                    </button>
                  </div>
                </div>

                {/* Partial Progress Bar for Quantitative / Duration / Numeric Habits */}
                {habit.trackingType !== 'boolean' && (
                  <div className="mt-3 pl-9 flex items-center gap-3">
                    <div className="flex-1 h-1.5 rounded-full bg-[#E9E1F5] dark:bg-[#383044] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#493B54] dark:bg-[#BCA9DC] transition-all duration-200"
                        style={{ width: `${Math.round(ratio * 100)}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono tabular-nums text-[#493B54]/70 dark:text-[#BCA9DC]/75 w-10 text-right">
                      {Math.round(ratio * 100)}%
                    </span>
                  </div>
                )}

                {/* Inline Note Editor */}
                {noteOpen && (
                  <div className="mt-3 pl-9 flex items-center gap-2">
                    <input
                      type="text"
                      value={log?.note ?? ''}
                      onChange={(e) =>
                        upsertHabitLog(habit.id, selectedDate, { note: e.target.value })
                      }
                      placeholder="Add context, energy level, or obstacles for this day..."
                      className="flex-1 px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821] text-[#302B34] dark:text-[#FFF9F0] focus:outline-none focus:ring-2 focus:ring-[#493B54]/30 dark:focus:ring-[#BCA9DC]/40"
                    />
                    <button
                      type="button"
                      onClick={() => setExpandedNoteId(null)}
                      className="px-3 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821]"
                    >
                      Done
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
