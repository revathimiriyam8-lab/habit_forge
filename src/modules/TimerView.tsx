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
