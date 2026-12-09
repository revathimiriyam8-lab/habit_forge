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

      if (forceRecent || roll < threshold) {
        logs.push({
          id: `log_${habit.id}_${dk}`,
          habitId: habit.id,
          date: dk,
          completed: true,
          value: habit.targetValue,
          note: offset === 1 ? 'Solid rhythm and steady focus.' : '',
          updatedAt: isoNow,
        });
      } else if (habit.trackingType !== 'boolean' && roll < threshold + 0.1) {
        const partial = Math.max(1, Math.round(habit.targetValue * 0.6));
        logs.push({
          id: `log_${habit.id}_${dk}`,
          habitId: habit.id,
          date: dk,
          completed: false,
          value: partial,
          note: 'Partial session on a busy day.',
          updatedAt: isoNow,
        });
      }
    }
  });

  const goals: Goal[] = [
    {
      id: 'goal_systems',
      title: 'Complete Applied Systems Engineering Book',
      description: 'Read, annotate, and summarize all 12 chapters with practical weekly notes.',
      category: 'Learning',
      priority: 'high',
      status: 'active',
      startDate: start30,
      deadline: addDays(todayKey, 34),
      measurementMode: 'milestones',
      currentValue: 7,
      targetValue: 12,
      unit: 'chapters',
      linkedHabitIds: ['hab_reading', 'hab_deepwork'],
      createdAt: isoNow,
      updatedAt: isoNow,
      milestones: [
        {
          id: 'ms_1',
          title: 'Foundations & Architecture (Ch. 1–4)',
          dueDate: addDays(todayKey, -10),
          completed: true,
          completedAt: addDays(todayKey, -11),
          tasks: [
            { id: 't_1', title: 'Read and highlight Chapters 1–4', kind: 'task', completed: true },
            { id: 't_2', title: 'Write 1-page synthesis outline', kind: 'checkpoint', completed: true },
          ],
        },
        {
          id: 'ms_2',
          title: 'Resilience & Reliability Patterns (Ch. 5–8)',
          dueDate: addDays(todayKey, 12),
          completed: false,
          tasks: [
            { id: 't_3', title: 'Read 25 pages every evening', kind: 'daily_action', completed: true },
            { id: 't_4', title: 'Complete Chapter 6–7 case diagrams', kind: 'weekly_target', completed: true },
            { id: 't_5', title: 'Draft Chapter 8 review notes', kind: 'task', completed: false },
          ],
        },
        {
          id: 'ms_3',
          title: 'Final Capstone Summary (Ch. 9–12)',
          dueDate: addDays(todayKey, 34),
          completed: false,
          tasks: [
            { id: 't_6', title: 'Finish remaining 4 chapters', kind: 'task', completed: false },
            { id: 't_7', title: 'Build personal reference checklist', kind: 'checkpoint', completed: false },
          ],
        },
      ],
    },
    {
      id: 'goal_halfmarathon',
      title: 'Build Aerobic Base to 120 km Running Volume',
      description: 'Consistent zone-2 cardio and strength work without injury.',
      category: 'Fitness',
      priority: 'high',
      status: 'active',
      startDate: start45,
      deadline: addDays(todayKey, 28),
      measurementMode: 'target',
      currentValue: 78,
      targetValue: 120,
      unit: 'km',
      linkedHabitIds: ['hab_strength', 'hab_walk'],
      createdAt: isoNow,
      updatedAt: isoNow,
      milestones: [
        {
          id: 'ms_run1',
          title: 'Reach 60 km cumulative base',
          dueDate: addDays(todayKey, -5),
          completed: true,
          tasks: [
            { id: 'tr_1', title: 'Log 3 structured sessions weekly', kind: 'weekly_target', completed: true },
          ],
        },
        {
          id: 'ms_run2',
          title: 'Complete 15 km long steady run',
          dueDate: addDays(todayKey, 18),
          completed: false,
          tasks: [
            { id: 'tr_2', title: 'Mobility warm-up before every session', kind: 'daily_action', completed: false },
            { id: 'tr_3', title: 'Tempo checkpoint test', kind: 'checkpoint', completed: false },
          ],
        },
      ],
    },
    {
      id: 'goal_emergency',
      title: 'Build 6-Month Calm Reserve Fund',
      description: 'Automate monthly transfers and trim unused recurring expenses.',
      category: 'Finance',
      priority: 'medium',
      status: 'active',
      startDate: start45,
      deadline: addDays(todayKey, 75),
      measurementMode: 'target',
      currentValue: 4200,
      targetValue: 6000,
      unit: 'USD',
      linkedHabitIds: ['hab_budget'],
      createdAt: isoNow,
      updatedAt: isoNow,
      milestones: [
        {
          id: 'ms_fin1',
          title: 'Audit all subscriptions and set weekly caps',
          dueDate: addDays(todayKey, -12),
          completed: true,
          tasks: [
            { id: 'tf_1', title: 'Cancel dormant accounts', kind: 'task', completed: true },
          ],
        },
        {
          id: 'ms_fin2',
          title: 'Hit $5,000 checkpoint',
          dueDate: addDays(todayKey, 35),
          completed: false,
          tasks: [
            { id: 'tf_2', title: 'Weekly Sunday ledger review', kind: 'weekly_target', completed: false },
          ],
        },
      ],
    },
  ];

  const routines: Routine[] = [
    {
      id: 'rt_morning',
      name: 'Calm Morning Launch',
      kind: 'morning',
      description: 'Structured 60-minute screen-free sequence to start the day grounded.',
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      createdAt: isoNow,
      steps: [
        { id: 'rs_1', title: 'Hydrate with 2 glasses of water', time: '07:00', durationMinutes: 5, habitId: 'hab_hydration' },
        { id: 'rs_2', title: 'Seated mindful breathing', time: '07:10', durationMinutes: 12, habitId: 'hab_meditation' },
        { id: 'rs_3', title: 'Review top 3 priorities for today', time: '07:25', durationMinutes: 10 },
        { id: 'rs_4', title: 'Sunlight walk or light mobility', time: '07:40', durationMinutes: 20, habitId: 'hab_walk' },
      ],
      completions: {
        [todayKey]: ['rs_1', 'rs_2'],
        [addDays(todayKey, -1)]: ['rs_1', 'rs_2', 'rs_3', 'rs_4'],
      },
    },
    {
      id: 'rt_evening',
      name: 'Evening Wind-Down',
      kind: 'evening',
      description: 'Clear tomorrow’s workspace and transition away from screens.',
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      createdAt: isoNow,
      steps: [
        { id: 're_1', title: 'Log daily habits and brief reflection', time: '20:45', durationMinutes: 10 },
        { id: 're_2', title: 'Prepare desk and tomorrow’s focus task', time: '21:00', durationMinutes: 10 },
        { id: 're_3', title: 'Read 25 pages in quiet lighting', time: '21:15', durationMinutes: 35, habitId: 'hab_reading' },
      ],
      completions: {
        [addDays(todayKey, -1)]: ['re_1', 're_2', 're_3'],
      },
    },
    {
      id: 'rt_deepwork',
      name: 'Deep Work Sprint',
      kind: 'work',
      description: 'High-output morning block with zero notifications.',
      daysOfWeek: [1, 2, 3, 4, 5],
      createdAt: isoNow,
      steps: [
        { id: 'rw_1', title: 'Close messaging tabs and enable focus timer', time: '09:00', durationMinutes: 5 },
        { id: 'rw_2', title: 'Core analytical or creative build session', time: '09:05', durationMinutes: 90, habitId: 'hab_deepwork' },
        { id: 'rw_3', title: 'Capture next-step handoff notes', time: '10:35', durationMinutes: 10 },
      ],
      completions: {
        [todayKey]: ['rw_1', 'rw_2'],
      },
    },
  ];

  const challenges: Challenge[] = [
    {
      id: 'ch_21reading',
      title: '21-Day Screen-Free Reading',
      description: 'Read at least 20 pages of a physical book every night before sleep.',
      category: 'Learning',
      durationDays: 21,
      startDate: addDays(todayKey, -12),
      dailyRequirement: '20+ pages before 22:30',
      completedDates: [
        addDays(todayKey, -12),
        addDays(todayKey, -11),
        addDays(todayKey, -10),
        addDays(todayKey, -9),
        addDays(todayKey, -8),
        addDays(todayKey, -6),
        addDays(todayKey, -5),
        addDays(todayKey, -4),
        addDays(todayKey, -3),
        addDays(todayKey, -2),
        addDays(todayKey, -1),
      ],
      archived: false,
      createdAt: isoNow,
    },
    {
      id: 'ch_30hydration',
      title: '30-Day Hydration Reset',
      description: 'Hit the full 8-glass daily water target for 30 consecutive days.',
      category: 'Health',
      durationDays: 30,
      startDate: addDays(todayKey, -8),
      dailyRequirement: '8 glasses logged before 20:00',
      completedDates: [
        addDays(todayKey, -8),
        addDays(todayKey, -7),
        addDays(todayKey, -6),
        addDays(todayKey, -5),
        addDays(todayKey, -4),
        addDays(todayKey, -3),
        addDays(todayKey, -2),
        addDays(todayKey, -1),
      ],
      archived: false,
      createdAt: isoNow,
    },
    {
      id: 'ch_7focus',
      title: '7-Day Morning Focus Sprint',
      description: 'Complete at least one 50-minute focus block before noon every day.',
      category: 'Productivity',
      durationDays: 7,
      startDate: addDays(todayKey, -3),
      dailyRequirement: '1 deep focus timer session',
      completedDates: [
        addDays(todayKey, -3),
        addDays(todayKey, -2),
        addDays(todayKey, -1),
        todayKey,
      ],
      archived: false,
      createdAt: isoNow,
    },
  ];

  const journal: JournalEntry[] = [
    {
      id: 'jr_1',
      date: todayKey,
      title: 'Steady morning cadence',
      content: 'Starting the morning with breathing before opening messages noticeably lowered mental friction during the deep work block.',
      mood: 'focused',
      habitReflection: 'Morning meditation and deep work pair naturally when stacked back-to-back.',
      goalReflection: 'On pace to finish Chapter 8 of the systems book ahead of next week’s checkpoint.',
      observations: 'Energy dipped slightly around 15:00 — getting the outdoor walk earlier helps.',
      tags: ['focus', 'morning', 'systems'],
      linkedHabitIds: ['hab_meditation', 'hab_deepwork'],
      linkedGoalIds: ['goal_systems'],
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      id: 'jr_2',
      date: addDays(todayKey, -1),
      title: 'Strength recovery and evening reading',
      content: 'Kept the strength workout moderate and focused on clean form. Finished 30 pages before lights out and slept deeply.',
      mood: 'calm',
      habitReflection: 'Scheduled rest days keep strength training sustainable without burnout.',
      goalReflection: 'Passed 78 km on the aerobic base goal; legs feel fresh.',
      observations: 'Putting the phone in another room at 21:00 made reading effortless.',
      tags: ['recovery', 'reading', 'sleep'],
      linkedHabitIds: ['hab_strength', 'hab_reading'],
      linkedGoalIds: ['goal_halfmarathon'],
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      id: 'jr_3',
      date: addDays(todayKey, -3),
      title: 'Weekly finance review clarity',
      content: 'Reviewed recurring expenses and moved the monthly surplus into the reserve fund. Small systems reduce background stress.',
      mood: 'energized',
      habitReflection: 'Three short expense reviews per week feel much lighter than one long monthly chore.',
      goalReflection: 'Calm reserve fund reached $4,200 — 70% of target.',
      observations: 'Clarity around numbers frees attention for deep creative work.',
      tags: ['finance', 'clarity'],
      linkedHabitIds: ['hab_budget'],
      linkedGoalIds: ['goal_emergency'],
      createdAt: isoNow,
      updatedAt: isoNow,
    },
  ];

  const timerSessions: TimerSession[] = [
    {
      id: 'ts_1',
      mode: 'focus',
      label: 'Systems Architecture Notes',
      durationSeconds: 3000,
      completedSeconds: 3000,
      completed: true,
      habitId: 'hab_deepwork',
      goalId: 'goal_systems',
      startedAt: isoNow,
      endedAt: isoNow,
      date: todayKey,
    },
    {
      id: 'ts_2',
      mode: 'pomodoro',
      label: 'Chapter 7 Diagramming',
      durationSeconds: 1500,
      completedSeconds: 1500,
      completed: true,
      habitId: 'hab_reading',
      goalId: 'goal_systems',
      startedAt: isoNow,
      endedAt: isoNow,
      date: addDays(todayKey, -1),
    },
    {
      id: 'ts_3',
      mode: 'pomodoro',
      label: 'Expense Categorization',
      durationSeconds: 1500,
      completedSeconds: 1500,
      completed: true,
      habitId: 'hab_budget',
      goalId: 'goal_emergency',
      startedAt: isoNow,
      endedAt: isoNow,
      date: addDays(todayKey, -2),
    },
  ];

  const reminders: Reminder[] = [
    {
      id: 'rem_1',
      title: 'Morning Mindful Breathing',
      time: '07:30',
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      habitId: 'hab_meditation',
      enabled: true,
      sound: true,
      notes: '12 minutes before checking phone',
    },
    {
      id: 'rem_2',
      title: 'Start Deep Work Block',
      time: '09:15',
      daysOfWeek: [1, 2, 3, 4, 5],
      habitId: 'hab_deepwork',
      enabled: true,
      sound: true,
      notes: 'Silence notifications and launch 50m timer',
    },
    {
      id: 'rem_3',
      title: 'Evening Reading & Journal',
      time: '21:15',
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      habitId: 'hab_reading',
      enabled: true,
      sound: false,
      notes: 'Dim lights and read 25 pages',
    },
  ];

  const activities: ActivityItem[] = [
    {
      id: 'act_1',
      timestamp: isoNow,
      type: 'habit',
      title: 'Completed Deep Work Block',
      detail: '90 min logged for today',
    },
    {
      id: 'act_2',
      timestamp: isoNow,
      type: 'timer',
      title: 'Finished 50m Focus Session',
      detail: 'Systems Architecture Notes',
    },
    {
      id: 'act_3',
      timestamp: isoNow,
      type: 'habit',
      title: 'Completed Mindful Breathing',
      detail: 'Daily streak extended',
    },
    {
      id: 'act_4',
      timestamp: isoNow,
      type: 'journal',
      title: 'Added Daily Reflection',
      detail: 'Steady morning cadence · Focused',
    },
    {
      id: 'act_5',
      timestamp: isoNow,
      type: 'challenge',
      title: 'Checked into 7-Day Focus Sprint',
      detail: 'Day 4 of 7 completed',
    },
  ];

  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    habits,
    logs,
    goals,
    routines,
    challenges,
    journal,
    timerSessions,
    reminders,
    activities,
  };
}
