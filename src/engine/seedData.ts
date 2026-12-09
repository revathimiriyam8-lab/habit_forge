import type {
  ActivityItem,
  Challenge,
  Goal,
  Habit,
  HabitForgeStore,
  HabitLog,
  JournalEntry,
  Reminder,
  Routine,
  TimerSession,
  UserSettings,
} from '../types/habitforge.ts';
import { addDays, getTodayKey, isHabitScheduledOnDate } from './habitEngine.ts';

export const DEFAULT_CATEGORIES = [
  'Health',
  'Fitness',
  'Learning',
  'Productivity',
  'Personal growth',
  'Finance',
  'Lifestyle',
];

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'light',
  accentVariant: 'plum',
  weekStart: 1,
  dateFormat: 'MMM d, yyyy',
  categories: [...DEFAULT_CATEGORIES],
  notificationsEnabled: false,
  notificationSound: true,
  defaultPomodoroMinutes: 25,
  defaultBreakMinutes: 5,
  userName: 'Maya',
  dashboardWidgets: {
    showTodayHabits: true,
    showStreaks: true,
    showGoals: true,
    showWeeklyProgress: true,
    showMonthlyStats: true,
    showRecentActivity: true,
  },
};

/**
 * Deterministic pseudo-random helper so sample history is realistic and reproducible
 * without ever hardcoding fake statistics (all charts/streaks compute directly from these logs).
 */
function seededFraction(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export function createSampleStore(todayKey: string = getTodayKey()): HabitForgeStore {
  const start45 = addDays(todayKey, -45);
  const start30 = addDays(todayKey, -30);
  const start21 = addDays(todayKey, -21);
  const isoNow = new Date().toISOString();

  const habits: Habit[] = [
    {
      id: 'hab_hydration',
      name: 'Morning Hydration',
      description: 'Drink 2.5 liters of filtered water spread evenly across the day.',
      category: 'Health',
      trackingType: 'quantity',
      targetValue: 8,
      unit: 'glasses',
      schedule: { type: 'daily' },
      startDate: start45,
      color: '#493B54',
      reminderTime: '08:00',
      archived: false,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      id: 'hab_deepwork',
      name: 'Deep Work Block',
      description: 'Uninterrupted focused work session before checking email or messages.',
      category: 'Productivity',
      trackingType: 'duration',
      targetValue: 90,
      unit: 'min',
      schedule: { type: 'weekdays' },
      startDate: start45,
      color: '#6E5583',
      reminderTime: '09:15',
      archived: false,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      id: 'hab_strength',
      name: 'Strength & Mobility',
      description: '45-minute progressive resistance and hip/shoulder mobility workout.',
      category: 'Fitness',
      trackingType: 'duration',
      targetValue: 45,
      unit: 'min',
      schedule: { type: 'specific_days', daysOfWeek: [1, 3, 5, 6] },
      startDate: start45,
      color: '#8E6DA8',
      reminderTime: '17:30',
      archived: false,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      id: 'hab_reading',
      name: 'Evening Reading',
      description: 'Read non-fiction or technical literature away from backlit screens.',
      category: 'Learning',
      trackingType: 'quantity',
      targetValue: 25,
      unit: 'pages',
      schedule: { type: 'daily' },
      startDate: start30,
      color: '#A5809F',
      reminderTime: '21:15',
      archived: false,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      id: 'hab_meditation',
      name: 'Mindful Breathing',
      description: 'Quiet 12-minute seated meditation to regulate focus and calm.',
      category: 'Personal growth',
      trackingType: 'boolean',
      targetValue: 1,
      unit: 'session',
      schedule: { type: 'daily' },
      startDate: start30,
      color: '#7D6891',
      reminderTime: '07:30',
      archived: false,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      id: 'hab_budget',
      name: 'Expense Review',
      description: 'Reconcile daily spending and categorize recurring subscriptions.',
      category: 'Finance',
      trackingType: 'boolean',
      targetValue: 1,
      unit: 'review',
      schedule: { type: 'times_per_week', timesPerWeek: 3 },
      startDate: start21,
      color: '#5B4968',
      reminderTime: '19:30',
      archived: false,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      id: 'hab_walk',
      name: 'Outdoor Sunlight Walk',
      description: 'Brisk 20-minute outdoor walk without headphones to reset posture.',
      category: 'Lifestyle',
      trackingType: 'numeric',
      targetValue: 6000,
      unit: 'steps',
      schedule: { type: 'daily' },
      startDate: start30,
      color: '#9C7C98',
      reminderTime: '13:00',
      archived: false,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
  ];

  // Generate 45 days of authentic, deterministic completion logs
  const logs: HabitLog[] = [];
  const rates: Record<string, number> = {
    hab_hydration: 0.88,
    hab_deepwork: 0.82,
    hab_strength: 0.78,
    hab_reading: 0.84,
    hab_meditation: 0.76,
    hab_budget: 0.55,
    hab_walk: 0.8,
  };

  habits.forEach((habit, hIdx) => {
    for (let offset = 45; offset >= 0; offset--) {
      const dk = addDays(todayKey, -offset);
      if (dk < habit.startDate) continue;
      if (!isHabitScheduledOnDate(habit, dk)) continue;

      // Keep today partially completed so Dashboard displays both completed & pending habits naturally
      if (offset === 0) {
        if (habit.id === 'hab_hydration') {
          logs.push({
            id: `log_${habit.id}_${dk}`,
            habitId: habit.id,
            date: dk,
            completed: false,
            value: 5,
            note: '5 glasses done before afternoon.',
            updatedAt: isoNow,
          });
        } else if (habit.id === 'hab_meditation' || habit.id === 'hab_deepwork') {
          logs.push({
            id: `log_${habit.id}_${dk}`,
            habitId: habit.id,
            date: dk,
            completed: true,
            value: habit.targetValue,
            note: 'Completed early with clear energy.',
            updatedAt: isoNow,
          });
        }
        continue;
      }

      // Ensure realistic active streaks in the recent 6 days for top habits
      const forceRecent = offset <= 6 && (habit.id === 'hab_hydration' || habit.id === 'hab_reading' || habit.id === 'hab_meditation');
      const roll = seededFraction((hIdx + 1) * 100 + offset * 17);
      const threshold = rates[habit.id] ?? 0.75;
