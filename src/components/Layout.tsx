import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Clock,
  FileText,
  Flame,
  Home,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Moon,
  Plus,
  Settings,
  Sun,
  Target,
  Trophy,
  Wrench,
  X,
} from 'lucide-react';
import { useHabitForge } from '../context/HabitForgeContext.tsx';
import type { ModuleRoute } from '../types/habitforge.ts';
import { formatDisplayDate } from '../engine/habitEngine.ts';

interface NavGroup {
  label: string;
  items: { id: ModuleRoute; title: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Daily System',
    items: [
      { id: 'landing', title: 'Landing Page', icon: Home },
      { id: 'dashboard', title: 'Dashboard', icon: LayoutDashboard },
      { id: 'tracker', title: 'Daily Tracker', icon: CheckSquare },
      { id: 'builder', title: 'Habit Builder', icon: Wrench },
    ],
  },
  {
    label: 'Consistency',
    items: [
      { id: 'calendar', title: 'Habit Calendar', icon: CalendarDays },
      { id: 'streaks', title: 'Streak Tracker', icon: Flame },
      { id: 'routines', title: 'Routine Designer', icon: ListChecks },
      { id: 'challenges', title: 'Challenge Studio', icon: Trophy },
    ],
  },
  {
    label: 'Goals & Reflection',
    items: [
      { id: 'goals', title: 'Goals & Breakdown', icon: Target },
      { id: 'analytics', title: 'Progress Analytics', icon: BarChart3 },
      { id: 'timer', title: 'Focus Timer', icon: Clock },
      { id: 'journal', title: 'Journal', icon: BookOpen },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { id: 'reminders', title: 'Reminders', icon: Bell },
      { id: 'reports', title: 'Reports Studio', icon: FileText },
      { id: 'settings', title: 'Personalization', icon: Settings },
    ],
  },
];

const ROUTE_META: Record<ModuleRoute, { title: string; group: string; ctaLabel?: string; ctaTarget?: ModuleRoute }> = {
  landing: { title: 'HabitForge Home', group: 'Overview', ctaLabel: 'Open Dashboard', ctaTarget: 'dashboard' },
  dashboard: { title: 'Personal Dashboard', group: 'Daily System', ctaLabel: 'New Habit', ctaTarget: 'builder' },
  tracker: { title: 'Daily Habit Tracker', group: 'Daily System', ctaLabel: 'Add Habit', ctaTarget: 'builder' },
  builder: { title: 'Habit Builder', group: 'Daily System' },
  calendar: { title: 'Habit Calendar', group: 'Consistency', ctaLabel: 'Log Today', ctaTarget: 'tracker' },
  streaks: { title: 'Streak Tracker', group: 'Consistency', ctaLabel: 'Daily Tracker', ctaTarget: 'tracker' },
  routines: { title: 'Routine Designer', group: 'Consistency' },
  challenges: { title: 'Challenge Studio', group: 'Consistency' },
  goals: { title: 'Goals & Breakdown Studio', group: 'Goals & Reflection' },
  analytics: { title: 'Progress Analytics', group: 'Goals & Reflection', ctaLabel: 'Reports Studio', ctaTarget: 'reports' },
  timer: { title: 'Productivity Timer', group: 'Goals & Reflection' },
  journal: { title: 'Journal & Reflection', group: 'Goals & Reflection' },
  reminders: { title: 'Reminder Planner', group: 'Workspace' },
  reports: { title: 'Reports Studio', group: 'Workspace' },
  settings: { title: 'Personalization & Storage', group: 'Workspace' },
};

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const {
    store,
    todayKey,
    activeRoute,
    setActiveRoute,
    updateSettings,
    toasts,
    dismissToast,
    currentUser,
    logoutAccount,
  } = useHabitForge();
  const [mobileOpen, setMobileOpen] = useState(false);

  const meta = ROUTE_META[activeRoute];
  const isDark = store.settings.theme === 'dark';

  const handleNav = (id: ModuleRoute) => {
    setActiveRoute(id);
    setMobileOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      {/* Brand Wordmark */}
      <div className="flex items-center justify-between px-6 py-5 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
        <button
          type="button"
          onClick={() => handleNav('landing')}
          className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#493B54] dark:focus-visible:ring-[#BCA9DC] rounded-lg"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821] font-display font-bold text-sm shrink-0">
            HF
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-[#302B34] dark:text-[#FFF9F0] whitespace-nowrap">
            HabitForge
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-2 rounded-lg text-[#493B54] dark:text-[#BCA9DC] hover:bg-[#E9E1F5]/60 dark:hover:bg-[#302B34]"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Primary navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-3 mb-1.5 text-xs font-medium text-[#493B54]/65 dark:text-[#BCA9DC]/65">
              {group.label}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeRoute === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleNav(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap ${
                        active
                          ? 'bg-[#E9E1F5] text-[#493B54] dark:bg-[#3A3045] dark:text-[#FFF9F0]'
                          : 'text-[#302B34]/80 dark:text-[#E9E1F5]/75 hover:bg-[#E9E1F5]/50 dark:hover:bg-[#2F2838] hover:text-[#302B34] dark:hover:text-[#FFF9F0]'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active
                            ? 'text-[#493B54] dark:text-[#BCA9DC]'
                            : 'text-[#493B54]/60 dark:text-[#BCA9DC]/60'
                        }`}
                      />
                      <span className="truncate">{item.title}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Bottom Theme Toggle, User Account & Sign Out Footer */}
      <div className="border-t border-[#493B54]/10 dark:border-[#BCA9DC]/12 px-4 py-3.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-medium text-[#302B34] dark:text-[#FFF9F0] truncate">
            {currentUser?.name || store.settings.userName || 'Personal Workspace'}
          </div>
          <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70 truncate">
            {currentUser?.email || 'Local JSON storage'}
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => updateSettings({ theme: isDark ? 'light' : 'dark' })}
            className="p-2 rounded-lg border border-[#493B54]/15 dark:border-[#BCA9DC]/20 text-[#493B54] dark:text-[#E9E1F5] hover:bg-[#E9E1F5]/60 dark:hover:bg-[#3A3045] transition-colors"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => logoutAccount()}
            className="p-2 rounded-lg border border-[#493B54]/15 dark:border-[#BCA9DC]/20 text-[#493B54] dark:text-[#E9E1F5] hover:bg-[#F3DCE8]/70 dark:hover:bg-[#3A3045] transition-colors"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#FFF9F0] dark:bg-[#1C1821] text-[#302B34] dark:text-[#F4EFFA]">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-[#231E2A] border-r border-[#493B54]/12 dark:border-[#BCA9DC]/14 z-20">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#302B34]/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-[#231E2A] border-r border-[#493B54]/15 dark:border-[#BCA9DC]/15 shadow-xl z-50">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area: Full-width edge-to-edge with zero left/right outer gaps */}
      <div className="flex-1 flex flex-col min-w-0 w-full lg:pl-64">
        {/* Clean Contextual Top Bar */}
        <header className="sticky top-0 z-10 h-16 w-full bg-[#FFF9F0]/95 dark:bg-[#1C1821]/95 backdrop-blur-md border-b border-[#493B54]/12 dark:border-[#BCA9DC]/14 px-5 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-1 rounded-lg text-[#493B54] dark:text-[#E9E1F5] hover:bg-[#E9E1F5]/70 dark:hover:bg-[#302B34]"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[#493B54]/60 dark:text-[#BCA9DC]/65 whitespace-nowrap">
                {meta.group}
              </span>
              <span className="hidden sm:inline text-[#493B54]/35 dark:text-[#BCA9DC]/35">/</span>
              <h1 className="font-display text-base sm:text-lg font-semibold text-[#302B34] dark:text-[#FFF9F0] truncate">
                {meta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline text-xs font-mono tabular-nums text-[#493B54]/70 dark:text-[#BCA9DC]/80 whitespace-nowrap">
              {formatDisplayDate(todayKey, store.settings.dateFormat)}
            </span>
            {meta.ctaLabel && meta.ctaTarget && (
              <button
                type="button"
                onClick={() => setActiveRoute(meta.ctaTarget!)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] hover:bg-[#302B34] dark:bg-[#BCA9DC] dark:text-[#1C1821] dark:hover:bg-[#E9E1F5] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                {meta.ctaLabel}
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport: Zero side gaps on both left and right sides */}
        <main className="hf-edge-workspace flex-1 w-full max-w-none px-0 py-0">
          {children}
        </main>
      </div>

      {/* Calm Toast Stack */}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm no-print"
          aria-live="polite"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#302B34] text-[#FFF9F0] dark:bg-[#E9E1F5] dark:text-[#302B34] shadow-lg text-sm"
            >
              <span>{t.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="opacity-70 hover:opacity-100 p-0.5"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
