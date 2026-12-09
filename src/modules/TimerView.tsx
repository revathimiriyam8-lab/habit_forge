import React, { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw, Trash2 } from 'lucide-react';
import { useHabitForge } from '../context/HabitForgeContext.tsx';
import type { TimerMode } from '../types/habitforge.ts';
import { formatDisplayDate } from '../engine/habitEngine.ts';

const TIMER_STATE_KEY = 'habitforge_timer_state_v1';

interface PersistedTimerState {
  mode: TimerMode;
  label: string;
  totalSeconds: number;
  remainingSeconds: number;
  running: boolean;
  targetEndMs: number | null;
  startedAtIso: string | null;
  habitId: string;
  goalId: string;
}

const MODE_PRESETS: { mode: TimerMode; title: string; minutes: number }[] = [
  { mode: 'pomodoro', title: 'Pomodoro', minutes: 25 },
  { mode: 'focus', title: 'Deep Focus', minutes: 50 },
  { mode: 'short_break', title: 'Short Break', minutes: 5 },
  { mode: 'long_break', title: 'Long Break', minutes: 15 },
  { mode: 'custom', title: 'Custom', minutes: 35 },
];

function loadTimerState(): PersistedTimerState {
  try {
    const raw = localStorage.getItem(TIMER_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedTimerState;
      if (parsed.running && parsed.targetEndMs) {
        const diffSec = Math.max(0, Math.ceil((parsed.targetEndMs - Date.now()) / 1000));
        return { ...parsed, remainingSeconds: diffSec };
      }
      return parsed;
    }
  } catch {
    // ignore storage read error
  }
  return {
    mode: 'pomodoro',
    label: 'Deep Focus Session',
    totalSeconds: 25 * 60,
    remainingSeconds: 25 * 60,
    running: false,
    targetEndMs: null,
    startedAtIso: null,
    habitId: '',
    goalId: '',
  };
}

export const TimerView: React.FC = () => {
  const { store, todayKey, addTimerSession, deleteTimerSession, pushToast } = useHabitForge();
  const [timer, setTimer] = useState<PersistedTimerState>(loadTimerState);
  const [customMinutes, setCustomMinutes] = useState<number>(35);

  // Persist timer state immediately for accurate recovery across module switches or page reloads
  useEffect(() => {
    try {
      localStorage.setItem(TIMER_STATE_KEY, JSON.stringify(timer));
    } catch {
      // ignore
    }
  }, [timer]);

  // Accurate wall-clock countdown loop
  useEffect(() => {
    if (!timer.running || !timer.targetEndMs) return;

    const tick = () => {
      const rem = Math.max(0, Math.ceil((timer.targetEndMs! - Date.now()) / 1000));
      if (rem <= 0) {
        const endedIso = new Date().toISOString();
        addTimerSession({
          mode: timer.mode,
          label: timer.label.trim() || 'Focus Session',
          durationSeconds: timer.totalSeconds,
          completedSeconds: timer.totalSeconds,
          completed: true,
          habitId: timer.habitId || undefined,
          goalId: timer.goalId || undefined,
          startedAt: timer.startedAtIso ?? endedIso,
          endedAt: endedIso,
          date: todayKey,
        });
        setTimer((prev) => ({
          ...prev,
          running: false,
          remainingSeconds: 0,
          targetEndMs: null,
        }));
      } else {
        setTimer((prev) => (prev.remainingSeconds !== rem ? { ...prev, remainingSeconds: rem } : prev));
      }
    };

    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [
    timer.running,
    timer.targetEndMs,
    timer.mode,
    timer.label,
    timer.totalSeconds,
    timer.habitId,
    timer.goalId,
    timer.startedAtIso,
    addTimerSession,
    todayKey,
  ]);

  const selectMode = (mode: TimerMode, minutes: number) => {
    const secs = Math.max(1, minutes) * 60;
    setTimer((prev) => ({
      ...prev,
      mode,
      totalSeconds: secs,
      remainingSeconds: secs,
      running: false,
      targetEndMs: null,
      startedAtIso: null,
    }));
  };

  const toggleRun = () => {
    setTimer((prev) => {
      if (prev.running) {
        const rem = prev.targetEndMs
          ? Math.max(0, Math.ceil((prev.targetEndMs - Date.now()) / 1000))
          : prev.remainingSeconds;
        return { ...prev, running: false, remainingSeconds: rem, targetEndMs: null };
      }
      const startFrom = prev.remainingSeconds > 0 ? prev.remainingSeconds : prev.totalSeconds;
      return {
        ...prev,
        running: true,
        remainingSeconds: startFrom,
        targetEndMs: Date.now() + startFrom * 1000,
        startedAtIso: prev.startedAtIso ?? new Date().toISOString(),
      };
    });
  };

  const resetTimer = () => {
    setTimer((prev) => ({
      ...prev,
      running: false,
      remainingSeconds: prev.totalSeconds,
      targetEndMs: null,
      startedAtIso: null,
    }));
  };

  const logPartialSession = () => {
    const elapsed = timer.totalSeconds - timer.remainingSeconds;
    if (elapsed < 60) {
      pushToast('Run the timer for at least 1 minute to log a partial session.', 'warning');
      return;
    }
    const nowIso = new Date().toISOString();
    addTimerSession({
      mode: timer.mode,
      label: timer.label.trim() || 'Focus Session',
      durationSeconds: timer.totalSeconds,
      completedSeconds: elapsed,
      completed: false,
      habitId: timer.habitId || undefined,
      goalId: timer.goalId || undefined,
      startedAt: timer.startedAtIso ?? nowIso,
      endedAt: nowIso,
      date: todayKey,
    });
    resetTimer();
  };

  const mins = Math.floor(timer.remainingSeconds / 60);
  const secs = timer.remainingSeconds % 60;
  const formattedClock = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const progressRatio =
    timer.totalSeconds > 0 ? 1 - timer.remainingSeconds / timer.totalSeconds : 0;

  const sessionStats = useMemo(() => {
    const todaySessions = store.timerSessions.filter((s) => s.date === todayKey);
    const todayMinutes = Math.round(
      todaySessions.reduce((sum, s) => sum + s.completedSeconds, 0) / 60
    );
    const totalMinutes = Math.round(
      store.timerSessions.reduce((sum, s) => sum + s.completedSeconds, 0) / 60
    );
    const completedCount = store.timerSessions.filter((s) => s.completed).length;
    return { todayMinutes, totalMinutes, completedCount };
  }, [store.timerSessions, todayKey]);

  const activeHabits = store.habits.filter((h) => !h.archived);
  const activeGoals = store.goals.filter((g) => g.status === 'active');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Focus Timer Instrument */}
      <section className="lg:col-span-7 bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6 sm:p-8 flex flex-col items-center">
        {/* Mode Presets */}
        <div className="flex items-center gap-1 p-1 bg-[#E9E1F5]/70 dark:bg-[#1C1821] rounded-lg flex-wrap justify-center">
          {MODE_PRESETS.map((p) => (
            <button
              key={p.mode}
              type="button"
              onClick={() =>
                selectMode(p.mode, p.mode === 'custom' ? customMinutes : p.minutes)
              }
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                timer.mode === p.mode
                  ? 'bg-white dark:bg-[#3A3045] text-[#302B34] dark:text-[#FFF9F0] shadow-xs'
                  : 'text-[#493B54]/75 dark:text-[#BCA9DC]/75'
              }`}
            >
              {p.title}
            </button>
          ))}
        </div>

        {timer.mode === 'custom' && (
          <div className="mt-4 flex items-center gap-2 text-xs">
            <label className="text-[#493B54]/75 dark:text-[#BCA9DC]/80">Custom minutes:</label>
            <input
              type="number"
              min={1}
              max={180}
              value={customMinutes}
              onChange={(e) => {
                const v = Math.max(1, Math.min(180, Number(e.target.value) || 1));
                setCustomMinutes(v);
                selectMode('custom', v);
              }}
              className="w-20 px-2.5 py-1.5 font-mono tabular-nums rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
            />
          </div>
        )}

        {/* Circular SVG Countdown Dial */}
        <div className="relative my-8 flex items-center justify-center">
          <svg className="h-60 w-60 -rotate-90" viewBox="0 0 220 220">
            <circle
              cx="110"
              cy="110"
              r="96"
              fill="none"
              stroke="currentColor"
              className="text-[#E9E1F5] dark:text-[#352C40]"
              strokeWidth="8"
            />
            <circle
              cx="110"
              cy="110"
              r="96"
              fill="none"
              stroke="currentColor"
              className="text-[#493B54] dark:text-[#BCA9DC] transition-all duration-300"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 96}
              strokeDashoffset={2 * Math.PI * 96 * (1 - progressRatio)}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-5xl font-semibold tabular-nums tracking-tight text-[#302B34] dark:text-[#FFF9F0]">
              {formattedClock}
            </span>
            <span className="mt-2 text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75 capitalize">
              {timer.mode.replace('_', ' ')} · {timer.running ? 'Running' : 'Paused'}
            </span>
          </div>
        </div>

        {/* Transport Controls */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleRun}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-medium bg-[#493B54] text-[#FFF9F0] hover:bg-[#302B34] dark:bg-[#BCA9DC] dark:text-[#1C1821] dark:hover:bg-[#E9E1F5] transition-colors"
          >
            {timer.running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {timer.running ? 'Pause' : 'Start Focus'}
          </button>
          <button
            type="button"
            onClick={resetTimer}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium border border-[#493B54]/20 dark:border-[#BCA9DC]/25 text-[#493B54] dark:text-[#E9E1F5] hover:bg-[#E9E1F5]/50 dark:hover:bg-[#352C40]"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>
          {timer.remainingSeconds < timer.totalSeconds && timer.remainingSeconds > 0 && (
            <button
              type="button"
              onClick={logPartialSession}
              className="px-4 py-2.5 rounded-lg text-sm font-medium bg-[#E9E1F5] text-[#493B54] dark:bg-[#352C40] dark:text-[#E9E1F5]"
            >
              Finish & Save
            </button>
          )}
        </div>

        {/* Session Context Inputs */}
        <div className="mt-7 pt-6 border-t border-[#493B54]/10 dark:border-[#BCA9DC]/12 w-full grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={timer.label}
            onChange={(e) => setTimer({ ...timer, label: e.target.value })}
            placeholder="Session label..."
            className="px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
          />
          <select
            value={timer.habitId}
            onChange={(e) => setTimer({ ...timer, habitId: e.target.value })}
            className="px-3 py-2 text-xs rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
          >
            <option value="">Link to habit (optional)</option>
            {activeHabits.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
          <select
            value={timer.goalId}
            onChange={(e) => setTimer({ ...timer, goalId: e.target.value })}
            className="px-3 py-2 text-xs rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
          >
            <option value="">Link to goal (optional)</option>
            {activeGoals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Right: Focus Summary & Session History */}
      <div className="lg:col-span-5 space-y-6">
        <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0] mb-4">
            Focus Summary
          </h3>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
                {sessionStats.todayMinutes}m
              </div>
              <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70 mt-0.5">Today</div>
            </div>
            <div className="border-x border-[#493B54]/10 dark:border-[#BCA9DC]/12">
              <div className="font-mono text-2xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
                {sessionStats.completedCount}
              </div>
              <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70 mt-0.5">
                Completed
              </div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
                {sessionStats.totalMinutes}m
              </div>
              <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70 mt-0.5">All-Time</div>
            </div>
          </div>
        </section>

        <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0] pb-3 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
            Session History
          </h3>
          {store.timerSessions.length === 0 ? (
            <p className="py-8 text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">
              Completed focus and Pomodoro sessions will be logged here automatically.
            </p>
          ) : (
            <ul className="divide-y divide-[#493B54]/10 dark:divide-[#BCA9DC]/12 mt-1 max-h-[380px] overflow-y-auto">
              {store.timerSessions.map((s) => (
                <li key={s.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#302B34] dark:text-[#FFF9F0] truncate">
                      {s.label}
                    </div>
                    <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70 font-mono tabular-nums">
                      {Math.round(s.completedSeconds / 60)} min · {s.mode.replace('_', ' ')} ·{' '}
                      {formatDisplayDate(s.date, store.settings.dateFormat)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteTimerSession(s.id)}
                    className="p-1.5 rounded text-[#493B54]/50 hover:text-[#8F3A4B] dark:hover:text-[#F3B0BE]"
                    aria-label="Delete timer session"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
