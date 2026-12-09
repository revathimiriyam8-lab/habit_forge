import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, LogIn, LogOut, Moon, Sun } from 'lucide-react';
import { useHabitForge } from '../context/HabitForgeContext.tsx';
import type { ModuleRoute } from '../types/habitforge.ts';
import {
  buildLogIndex,
  calculateDailySummary,
  calculateHabitStats,
  computeAnalytics,
  isHabitCompletedOnDate,
  isHabitScheduledOnDate,
} from '../engine/habitEngine.ts';

const HERO_IMG = '/src/assets/images/hero_habitforge_desk_1796623173394.jpg';
const STUDIO_IMG = '/src/assets/images/ritual_planner_studio_1796623173212.jpg';

const CAPABILITIES: {
  num: string;
  title: string;
  summary: string;
  detail: string;
  route: ModuleRoute;
  cta: string;
  span: string;
  surface: string;
}[] = [
  {
    num: '01.',
    title: 'Daily Habit Tracker & Custom Schedules',
    summary:
      'Log binary check-offs, quantities, durations, and numeric targets with partial progress bars and per-day context notes.',
    detail: 'Daily · Weekdays · Weekends · Specific Days · Monthly · Times/Week',
    route: 'tracker',
    cta: 'Open Daily Tracker',
    span: 'lg:col-span-7',
    surface: 'bg-white dark:bg-[#231E2A]',
  },
  {
    num: '02.',
    title: 'Rest-Day Aware Calendar & Streaks',
    summary:
      'Unscheduled days are respected automatically as rest days so sustainable routines never break streaks or count as missed.',
    detail: 'Monthly Grid · Weekly Overview · 12-Week Heatmap · Consistency Score',
    route: 'calendar',
    cta: 'Open Calendar',
    span: 'lg:col-span-5',
    surface: 'bg-[#FFF9F0] dark:bg-[#1C1821]',
  },
  {
    num: '03.',
    title: 'Goal Breakdown Studio',
    summary:
      'Convert ambitious deadlines into structured milestones, daily actions, weekly targets, and measurable checkpoints.',
    detail: 'Target Progress · Milestone Trees · Priority Deadlines',
    route: 'goals',
    cta: 'Open Goal Studio',
    span: 'lg:col-span-5',
    surface: 'bg-[#E9E1F5]/55 dark:bg-[#292233]',
  },
  {
    num: '04.',
    title: 'Routine Designer & Challenge Studio',
    summary:
      'Sequence morning, evening, study, fitness, and work blocks by time alongside structured 7, 21, and 30-day personal sprints.',
    detail: 'Timed Steps · Habit Linking · Daily Challenge Grids',
    route: 'routines',
    cta: 'Design Routines',
    span: 'lg:col-span-7',
    surface: 'bg-white dark:bg-[#231E2A]',
  },
  {
    num: '05.',
    title: 'Deterministic Progress Analytics & Reports',
    summary:
      'Interactive SVG trend lines, weekly and monthly bar charts, category performance breakdowns, and printable CSV/JSON exports.',
    detail: 'Python Django & Flask Engine · Zero Hardcoded Metrics',
    route: 'analytics',
    cta: 'View Analytics',
    span: 'lg:col-span-7',
    surface: 'bg-[#FFF9F0] dark:bg-[#1C1821]',
  },
  {
    num: '06.',
    title: 'Focus Timer, Local Journal & Reminders',
    summary:
      'Pomodoro and deep focus sessions with wall-clock state recovery, searchable local reflections, and scheduled in-tab reminders.',
    detail: 'State Recovery · Mood & Habit Reflections · Local Alerts',
    route: 'timer',
    cta: 'Launch Focus Timer',
    span: 'lg:col-span-5',
    surface: 'bg-[#F3DCE8]/45 dark:bg-[#2C212E]',
  },
];

export const LandingPage: React.FC = () => {
  const {
    store,
    todayKey,
    setActiveRoute,
    toggleHabitCompletion,
    updateSettings,
    currentUser,
    isAuthenticated,
    openAuthModal,
    requireAuth,
    logoutAccount,
  } = useHabitForge();

  const [heroImgBroken, setHeroImgBroken] = useState(false);
  const [studioImgBroken, setStudioImgBroken] = useState(false);

  const isDark = store.settings.theme === 'dark';

  const {
    activeHabits,
    scheduledToday,
    todaySummary,
    topStreak,
    activeGoalsCount,
    last7Days,
  } = useMemo(() => {
    const active = store.habits.filter((h) => !h.archived);
    const scheduled = active.filter((h) => isHabitScheduledOnDate(h, todayKey));
    const summary = calculateDailySummary(active, store.logs, todayKey);
    const streaks = active.map((h) =>
      calculateHabitStats(h, store.logs, todayKey, store.settings.weekStart)
    );
    const best = streaks.reduce((max, s) => Math.max(max, s.currentStreak), 0);
    const goalsCount = store.goals.filter((g) => g.status === 'active').length;
    const analytics = computeAnalytics(active, store.logs, todayKey, store.settings.weekStart, 7);

    return {
      activeHabits: active,
      scheduledToday: scheduled,
      todaySummary: summary,
      topStreak: best,
      activeGoalsCount: goalsCount,
      last7Days: analytics.dailySeries,
    };
  }, [store.habits, store.logs, store.goals, store.settings.weekStart, todayKey]);

  const logIndex = useMemo(() => buildLogIndex(store.logs), [store.logs]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="w-full min-h-screen bg-[#FFF9F0] dark:bg-[#1C1821] text-[#302B34] dark:text-[#F4EFFA] m-0 p-0">
      {/* Top Bar Contract: 3 zones strictly, edge-to-edge full width */}
      <header className="sticky top-0 z-30 w-full bg-[#FFF9F0]/95 dark:bg-[#1C1821]/95 backdrop-blur-md border-b border-[#493B54]/14 dark:border-[#BCA9DC]/16">
        <div className="w-full flex items-center justify-between gap-8 px-6 lg:px-10 h-16">
          {/* Zone 1: Single text element brand wordmark */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="font-display text-lg font-bold tracking-tight text-[#302B34] dark:text-[#FFF9F0] whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#493B54] rounded"
          >
            HabitForge
          </button>

          {/* Zone 2: 4 concise single-line text links */}
          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#493B54]/80 dark:text-[#E9E1F5]/80"
            aria-label="Landing navigation"
          >
            <button
              type="button"
              onClick={() => scrollToSection('system')}
              className="hover:text-[#302B34] dark:hover:text-[#FFF9F0] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              System
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('capabilities')}
              className="hover:text-[#302B34] dark:hover:text-[#FFF9F0] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('live-preview')}
              className="hover:text-[#302B34] dark:hover:text-[#FFF9F0] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Live Pulse
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('architecture')}
              className="hover:text-[#302B34] dark:hover:text-[#FFF9F0] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Local Storage
            </button>
          </nav>

          {/* Zone 3: 1 primary CTA — Sign In when logged out, Open Workspace when logged in */}
          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => setActiveRoute('dashboard')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] hover:bg-[#302B34] dark:bg-[#BCA9DC] dark:text-[#1C1821] dark:hover:bg-[#E9E1F5] transition-colors whitespace-nowrap shrink-0"
            >
              Open Workspace
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                openAuthModal('Sign in or create a local account to open your HabitForge workspace.', () =>
                  setActiveRoute('dashboard')
                )
              }
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] hover:bg-[#302B34] dark:bg-[#BCA9DC] dark:text-[#1C1821] dark:hover:bg-[#E9E1F5] transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign In
            </button>
          )}
        </div>
      </header>

      {/* Hero Split: Flush edge-to-edge, zero horizontal gap left-to-right */}
