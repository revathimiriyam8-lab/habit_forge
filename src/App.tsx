import React from 'react';
import { X } from 'lucide-react';
import { HabitForgeProvider, useHabitForge } from './context/HabitForgeContext.tsx';
import { Layout } from './components/Layout.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { LandingPage } from './modules/LandingPage.tsx';
import { DashboardView } from './modules/DashboardView.tsx';
import { DailyTrackerView } from './modules/DailyTrackerView.tsx';
import { HabitBuilderView } from './modules/HabitBuilderView.tsx';
import { HabitCalendarView } from './modules/HabitCalendarView.tsx';
import { StreakTrackerView } from './modules/StreakTrackerView.tsx';
import { GoalsView } from './modules/GoalsView.tsx';
import { RoutinesView } from './modules/RoutinesView.tsx';
import { AnalyticsView } from './modules/AnalyticsView.tsx';
import { TimerView } from './modules/TimerView.tsx';
import { ChallengesView } from './modules/ChallengesView.tsx';
import { JournalView } from './modules/JournalView.tsx';
import { RemindersView } from './modules/RemindersView.tsx';
import { ReportsView } from './modules/ReportsView.tsx';
import { SettingsView } from './modules/SettingsView.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';

const ActiveModule: React.FC = () => {
  const { activeRoute, loading } = useHabitForge();

  if (loading) {
    return (
      <div className="w-full space-y-0 animate-pulse">
        <div className="h-20 bg-[#E9E1F5]/50 dark:bg-[#2A2433] border-b border-[#493B54]/10" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-0">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 bg-white dark:bg-[#25202C] border-b border-r border-[#493B54]/10" />
          ))}
        </div>
        <div className="h-80 bg-white dark:bg-[#25202C] border-b border-[#493B54]/10" />
      </div>
    );
  }

  switch (activeRoute) {
    case 'dashboard':
      return <DashboardView />;
    case 'tracker':
      return <DailyTrackerView />;
    case 'builder':
      return <HabitBuilderView />;
    case 'calendar':
      return <HabitCalendarView />;
    case 'streaks':
      return <StreakTrackerView />;
    case 'goals':
      return <GoalsView />;
    case 'routines':
      return <RoutinesView />;
    case 'analytics':
      return <AnalyticsView />;
    case 'timer':
      return <TimerView />;
    case 'challenges':
      return <ChallengesView />;
    case 'journal':
      return <JournalView />;
    case 'reminders':
      return <RemindersView />;
    case 'reports':
      return <ReportsView />;
    case 'settings':
      return <SettingsView />;
    default:
      return <DashboardView />;
  }
};

const AppRouter: React.FC = () => {
  const { activeRoute, isAuthenticated, toasts, dismissToast } = useHabitForge();

  const showLanding = activeRoute === 'landing' || !isAuthenticated;

  return (
    <>
      {showLanding ? (
        <>
          <LandingPage />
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
        </>
      ) : (
        <Layout>
          <ActiveModule />
        </Layout>
      )}
      <AuthModal />
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <HabitForgeProvider>
        <AppRouter />
      </HabitForgeProvider>
    </ErrorBoundary>
  );
}
