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
