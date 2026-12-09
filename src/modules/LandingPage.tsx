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
      <section
        id="system"
        className="w-full grid grid-cols-1 lg:grid-cols-12 gap-0 items-stretch border-b border-[#493B54]/14 dark:border-[#BCA9DC]/16"
      >
        <div className="lg:col-span-6 flex flex-col justify-between p-8 sm:p-12 lg:p-16 xl:p-20 bg-[#FFF9F0] dark:bg-[#1C1821] lg:border-r border-[#493B54]/14 dark:border-[#BCA9DC]/16">
          <div>
            <div className="text-xs font-medium text-[#493B54]/75 dark:text-[#BCA9DC]/85 flex items-center gap-2 flex-wrap">
              <span>Offline-First Productivity System</span>
              <span aria-hidden="true">·</span>
              <span>Zero Database</span>
              <span aria-hidden="true">·</span>
              <span>Local JSON Persistence</span>
            </div>

            <h1 className="mt-6 font-display font-bold tracking-tight text-[#302B34] dark:text-[#FFF9F0] leading-[1.08] text-[clamp(2.35rem,4vw,3.75rem)] max-w-2xl">
              Build durable daily habits and measurable goals in one calm local workspace.
            </h1>

            <p className="mt-6 text-base leading-relaxed text-[#302B34]/80 dark:text-[#E9E1F5]/80 max-w-xl">
              HabitForge unites daily habit check-ins, rest-day aware streak tracking, goal milestone breakdowns, timed routines, focus sessions, and deterministic analytics—stored entirely on your own machine in readable JSON files.
            </p>

            <div className="mt-9 flex items-center gap-5 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveRoute('dashboard')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-medium bg-[#493B54] text-[#FFF9F0] hover:bg-[#302B34] dark:bg-[#BCA9DC] dark:text-[#1C1821] dark:hover:bg-[#E9E1F5] transition-colors whitespace-nowrap shrink-0"
              >
                Enter Personal Dashboard
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveRoute('analytics')}
                className="text-sm font-medium text-[#493B54] dark:text-[#BCA9DC] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Inspect Progress Analytics
              </button>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-[#493B54]/12 dark:border-[#BCA9DC]/14 text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75 flex items-center gap-3 flex-wrap">
            <span>15 Integrated Modules</span>
            <span aria-hidden="true">·</span>
            <span>Django &amp; Flask Local Engine</span>
            <span aria-hidden="true">·</span>
            <span>CSV &amp; JSON Export</span>
          </div>
        </div>

        {/* Right Hero Carrier: Full-bleed edge-to-edge photograph with zero side gap */}
        <div className="lg:col-span-6 relative min-h-[340px] sm:min-h-[440px] lg:min-h-[580px] bg-[#E9E1F5] dark:bg-[#282130] overflow-hidden">
          {!heroImgBroken ? (
            <img
              src={HERO_IMG}
              alt="Minimalist morning desk with linen habit journal, dark plum mug, and lavender stems in natural light"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgBroken(true)}
              className="w-full h-full object-cover block"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-12 bg-gradient-to-br from-[#E9E1F5] via-[#FFF9F0] to-[#F3DCE8] dark:from-[#2B2336] dark:via-[#1C1821] dark:to-[#322434]">
              <div className="text-center">
                <div className="font-display text-2xl font-bold text-[#493B54] dark:text-[#E9E1F5]">
                  HabitForge
                </div>
                <p className="text-sm text-[#493B54]/70 dark:text-[#BCA9DC]/80 mt-1">
                  Calm daily rhythm &amp; local goal tracking
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Full-Width 4-Column Live Metrics Strip (zero left/right gaps, live data from store) */}
      <section className="w-full grid grid-cols-2 lg:grid-cols-4 gap-0 border-b border-[#493B54]/14 dark:border-[#BCA9DC]/16 bg-white dark:bg-[#231E2A]">
        <button
          type="button"
          onClick={() => setActiveRoute('tracker')}
          className="text-left p-6 sm:p-8 border-b lg:border-b-0 border-r border-[#493B54]/12 dark:border-[#BCA9DC]/14 hover:bg-[#E9E1F5]/35 dark:hover:bg-[#2D2537] transition-colors"
        >
          <div className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">Today’s Completion</div>
          <div className="mt-2 font-mono text-3xl sm:text-4xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
            {todaySummary.completionPercentage}%
          </div>
          <div className="mt-1.5 text-xs font-mono tabular-nums text-[#493B54]/65 dark:text-[#BCA9DC]/70">
            {todaySummary.completedCount} of {todaySummary.scheduledCount} scheduled done
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveRoute('builder')}
          className="text-left p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-[#493B54]/12 dark:border-[#BCA9DC]/14 hover:bg-[#E9E1F5]/35 dark:hover:bg-[#2D2537] transition-colors"
        >
          <div className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">Active Habits Tracked</div>
          <div className="mt-2 font-mono text-3xl sm:text-4xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
            {activeHabits.length}
          </div>
          <div className="mt-1.5 text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70">
            Custom schedules &amp; rest days
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveRoute('streaks')}
          className="text-left p-6 sm:p-8 border-r border-[#493B54]/12 dark:border-[#BCA9DC]/14 hover:bg-[#E9E1F5]/35 dark:hover:bg-[#2D2537] transition-colors"
        >
          <div className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">Leading Active Streak</div>
          <div className="mt-2 font-mono text-3xl sm:text-4xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
            {topStreak}
          </div>
          <div className="mt-1.5 text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70">
            Computed deterministically
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveRoute('goals')}
          className="text-left p-6 sm:p-8 hover:bg-[#E9E1F5]/35 dark:hover:bg-[#2D2537] transition-colors"
        >
          <div className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">Active Goals</div>
          <div className="mt-2 font-mono text-3xl sm:text-4xl font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
            {activeGoalsCount}
          </div>
          <div className="mt-1.5 text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70">
            Milestones &amp; daily actions
          </div>
        </button>
      </section>

      {/* Capabilities Asymmetric Bento Grid: Full-bleed edge-to-edge, zero outer/inner gaps */}
      <section id="capabilities" className="w-full border-b border-[#493B54]/14 dark:border-[#BCA9DC]/16">
        <div className="w-full px-8 sm:px-12 lg:px-16 py-12 bg-[#FFF9F0] dark:bg-[#1C1821] border-b border-[#493B54]/12 dark:border-[#BCA9DC]/14 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-[#493B54]/70 dark:text-[#BCA9DC]/75">
              Complete Productivity Architecture
            </div>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#302B34] dark:text-[#FFF9F0]">
              Every module wired to live calculations and local JSON files
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveRoute('builder')}
            className="text-sm font-medium text-[#493B54] dark:text-[#BCA9DC] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            Create a habit now
          </button>
        </div>

        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-0">
          {CAPABILITIES.map((cap, idx) => {
            const isLeftEdge = idx % 2 === 0;
            const isBottomRow = idx >= CAPABILITIES.length - 2;
            return (
              <div
                key={cap.num}
                onClick={() => setActiveRoute(cap.route)}
                className={`${cap.span} ${cap.surface} p-8 sm:p-12 lg:p-14 flex flex-col justify-between gap-8 cursor-pointer hover:bg-[#E9E1F5]/25 dark:hover:bg-[#2C2436] transition-colors ${
                  isLeftEdge ? 'lg:border-r border-[#493B54]/12 dark:border-[#BCA9DC]/14' : ''
                } ${!isBottomRow ? 'border-b border-[#493B54]/12 dark:border-[#BCA9DC]/14' : 'border-b lg:border-b-0 border-[#493B54]/12 dark:border-[#BCA9DC]/14 last:border-b-0'}`}
              >
                <div>
                  <div className="font-mono text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70">
                    {cap.num}
                  </div>
                  <h3 className="mt-2 font-display text-xl font-semibold text-[#302B34] dark:text-[#FFF9F0]">
                    {cap.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#302B34]/75 dark:text-[#E9E1F5]/75 max-w-xl">
                    {cap.summary}
                  </p>
                </div>

                <div className="pt-5 border-t border-[#493B54]/10 dark:border-[#BCA9DC]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70">
                    {cap.detail}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveRoute(cap.route);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#493B54] dark:text-[#BCA9DC] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                  >
                    {cap.cta}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Interactive Split Section: Flush edge-to-edge photo + live check-in & 7-day SVG preview */}
      <section
        id="live-preview"
        className="w-full grid grid-cols-1 lg:grid-cols-12 gap-0 items-stretch border-b border-[#493B54]/14 dark:border-[#BCA9DC]/16"
      >
        <div className="lg:col-span-6 relative min-h-[340px] lg:min-h-[520px] bg-[#E9E1F5] dark:bg-[#282130] lg:border-r border-[#493B54]/14 dark:border-[#BCA9DC]/16 overflow-hidden">
          {!studioImgBroken ? (
            <img
              src={STUDIO_IMG}
              alt="Calm oak study nook with warm cream walls, muted lavender ceramics, brass desk timer, and linen journal"
              referrerPolicy="no-referrer"
              onError={() => setStudioImgBroken(true)}
              className="w-full h-full object-cover block"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-12 bg-[#E9E1F5] dark:bg-[#282130]">
              <span className="font-display text-lg text-[#493B54] dark:text-[#E9E1F5]">
                Quiet Daily Systems
              </span>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 p-8 sm:p-12 lg:p-16 bg-white dark:bg-[#231E2A] flex flex-col justify-between gap-8">
          <div>
            <div className="text-xs font-medium text-[#493B54]/70 dark:text-[#BCA9DC]/75">
              Interactive Workspace Preview · Live Local Data
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-[#302B34] dark:text-[#FFF9F0]">
              Try checking off today’s habits directly
            </h2>
            <p className="mt-2 text-sm text-[#302B34]/75 dark:text-[#E9E1F5]/75">
              Every toggle immediately persists to <span className="font-mono text-xs">HabitForgeData/habits.json</span> and updates your 7-day completion bars below.
            </p>

            {/* Interactive Habit Check-in List */}
            <ul className="mt-6 divide-y divide-[#493B54]/10 dark:divide-[#BCA9DC]/12 border-y border-[#493B54]/10 dark:border-[#BCA9DC]/12">
              {scheduledToday.slice(0, 4).map((habit) => {
                const log = logIndex.get(`${habit.id}::${todayKey}`);
                const done = isHabitCompletedOnDate(habit, log);
                return (
                  <li key={habit.id} className="py-3.5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          requireAuth(
                            () => toggleHabitCompletion(habit.id, todayKey),
                            `Sign in to check off "${habit.name}" and save your daily progress.`
                          )
                        }
                        aria-label={done ? `Undo ${habit.name}` : `Complete ${habit.name}`}
                        className={`h-6 w-6 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          done
                            ? 'bg-[#493B54] border-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:border-[#BCA9DC] dark:text-[#1C1821]'
                            : 'border-[#493B54]/35 dark:border-[#BCA9DC]/40 hover:border-[#493B54]'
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
                        <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70">
                          {habit.category} ·{' '}
                          {habit.trackingType === 'boolean'
                            ? done
                              ? 'Completed'
                              : 'Pending'
                            : `${log?.value ?? 0}/${habit.targetValue} ${habit.unit}`}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-[#493B54]/70 dark:text-[#BCA9DC]/75 shrink-0">
                      {done ? '100%' : '0%'}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Live 7-Day Adherence Mini-Bars */}
          <div>
            <div className="flex items-center justify-between text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75 mb-3">
              <span>Live 7-Day Completion Rhythm</span>
              <span className="font-mono tabular-nums font-semibold text-[#302B34] dark:text-[#FFF9F0]">
                Today: {todaySummary.completionPercentage}%
              </span>
            </div>
            <div className="grid grid-cols-7 gap-2 items-end h-24">
              {last7Days.map((day) => (
                <div key={day.date} className="flex flex-col items-center gap-1 h-full justify-end">
                  <div className="w-full h-16 rounded-md bg-[#E9E1F5]/80 dark:bg-[#352C40] flex items-end overflow-hidden">
                    <div
                      className={`w-full transition-all duration-300 ${
                        day.date === todayKey
                          ? 'bg-[#493B54] dark:bg-[#BCA9DC]'
                          : 'bg-[#BCA9DC] dark:bg-[#7A6496]'
                      }`}
                      style={{ height: `${Math.max(6, day.percentage)}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono tabular-nums text-[#493B54]/65 dark:text-[#BCA9DC]/65">
                    {day.label.split(' ')[1]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Architecture Band: 3 Equal Edge-to-Edge Columns with zero gaps */}
      <section
        id="architecture"
        className="w-full grid grid-cols-1 lg:grid-cols-3 gap-0 border-b border-[#493B54]/14 dark:border-[#BCA9DC]/16 bg-[#FFF9F0] dark:bg-[#1C1821]"
      >
        <div className="p-8 sm:p-12 border-b lg:border-b-0 lg:border-r border-[#493B54]/12 dark:border-[#BCA9DC]/14">
          <div className="font-mono text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70">
            Local File Persistence
          </div>
          <h3 className="mt-2 font-display text-lg font-semibold text-[#302B34] dark:text-[#FFF9F0]">
            Zero Database Lock-In
          </h3>
          <p className="mt-2.5 text-sm leading-relaxed text-[#302B34]/75 dark:text-[#E9E1F5]/75">
            Every habit, goal, routine, challenge, journal entry, and backup lives inside human-readable JSON files in <span className="font-mono text-xs">HabitForgeData/</span> mirrored to Browser LocalStorage.
          </p>
        </div>

        <div className="p-8 sm:p-12 border-b lg:border-b-0 lg:border-r border-[#493B54]/12 dark:border-[#BCA9DC]/14">
          <div className="font-mono text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70">
            Deterministic Engine
          </div>
          <h3 className="mt-2 font-display text-lg font-semibold text-[#302B34] dark:text-[#FFF9F0]">
            Real Math, Never Fabricated Stats
          </h3>
          <p className="mt-2.5 text-sm leading-relaxed text-[#302B34]/75 dark:text-[#E9E1F5]/75">
            Backed by Python Django and a specialized Flask analytics service that validate calendar leap years, time zone boundaries, and scheduled rest days deterministically.
          </p>
        </div>

        <div className="p-8 sm:p-12">
          <div className="font-mono text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70">
            Ownership &amp; Portability
          </div>
          <h3 className="mt-2 font-display text-lg font-semibold text-[#302B34] dark:text-[#FFF9F0]">
            One-Click Backups &amp; Printable Reports
          </h3>
          <p className="mt-2.5 text-sm leading-relaxed text-[#302B34]/75 dark:text-[#E9E1F5]/75">
            Generate weekly, monthly, habit performance, and goal achievement reports in CSV or JSON, print clean summaries, and restore point-in-time local backups anytime.
          </p>
        </div>
      </section>

      {/* Final Conversion Band + Quiet Edge-to-Edge Footer */}
      <section className="w-full bg-[#493B54] dark:bg-[#272030] text-[#FFF9F0] px-8 sm:px-12 lg:px-16 py-14 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Ready to build a calmer daily system?
          </h2>
          <p className="mt-2 text-sm text-[#E9E1F5]/85 max-w-xl">
            Step directly into your local HabitForge workspace—no sign-ups, no cloud lock-in, and every control connected to live persistence.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveRoute('dashboard')}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-medium bg-[#FFF9F0] text-[#302B34] hover:bg-[#E9E1F5] transition-colors whitespace-nowrap shrink-0 w-fit"
        >
          Open HabitForge Workspace
          <ArrowRight className="h-4 w-4" />
        </button>
      </section>

      <footer className="w-full bg-white dark:bg-[#1C1821] border-t border-[#493B54]/12 dark:border-[#BCA9DC]/14 px-8 sm:px-12 lg:px-16 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="font-display font-semibold text-[#302B34] dark:text-[#FFF9F0]">
            HabitForge
          </span>
          <span aria-hidden="true">·</span>
          <span>Offline-First Personal Habit &amp; Goal Platform</span>
        </div>

        <div className="flex items-center gap-5 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveRoute('dashboard')}
            className="hover:text-[#302B34] dark:hover:text-[#FFF9F0] hover:underline"
          >
            Dashboard
          </button>
          <button
            type="button"
            onClick={() => setActiveRoute('reports')}
            className="hover:text-[#302B34] dark:hover:text-[#FFF9F0] hover:underline"
          >
            Reports Studio
          </button>
          <button
            type="button"
            onClick={() => setActiveRoute('settings')}
            className="hover:text-[#302B34] dark:hover:text-[#FFF9F0] hover:underline"
          >
            Personalization
          </button>
          <button
            type="button"
            onClick={() => updateSettings({ theme: isDark ? 'light' : 'dark' })}
            className="inline-flex items-center gap-1.5 hover:text-[#302B34] dark:hover:text-[#FFF9F0]"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            {isDark ? 'Light Mode' : 'Dark Mode'}
          </button>
          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => logoutAccount()}
              className="inline-flex items-center gap-1.5 text-[#493B54] dark:text-[#E9E1F5] hover:underline"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out ({currentUser?.name})
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                openAuthModal('Sign in to your local HabitForge account.', () =>
                  setActiveRoute('dashboard')
                )
              }
              className="inline-flex items-center gap-1.5 text-[#493B54] dark:text-[#E9E1F5] hover:underline"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign In
            </button>
          )}
        </div>
      </footer>
    </div>
  );
};
