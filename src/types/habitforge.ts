export type HabitTrackingType = 'boolean' | 'quantity' | 'duration' | 'numeric';

export type HabitFrequencyType =
  | 'daily'
  | 'weekdays'
  | 'weekends'
  | 'specific_days'
  | 'times_per_week'
  | 'monthly_days';

export interface HabitSchedule {
  type: HabitFrequencyType;
  /** 0 = Sunday .. 6 = Saturday, used for specific_days */
  daysOfWeek?: number[];
  /** Used for times_per_week (e.g. 3 times per week) */
  timesPerWeek?: number;
  /** Days of month 1..31, used for monthly_days */
  daysOfMonth?: number[];
}

export interface Habit {
  id: string;
  name: string;
  description: string;
  category: string;
  trackingType: HabitTrackingType;
  targetValue: number;
  unit: string;
  schedule: HabitSchedule;
  startDate: string; // YYYY-MM-DD in local time
  color: string;
  reminderTime?: string; // HH:mm
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HabitLog {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD
  completed: boolean;
  value: number; // 1 for boolean complete, or quantity/minutes/number
  note: string;
  updatedAt: string;
}

export type GoalPriority = 'low' | 'medium' | 'high';
export type GoalStatus = 'active' | 'completed' | 'archived';

export interface GoalMilestone {
  id: string;
  title: string;
  dueDate?: string;
  completed: boolean;
  completedAt?: string;
  tasks: GoalSubtask[];
}

export interface GoalSubtask {
  id: string;
  title: string;
  kind: 'task' | 'daily_action' | 'weekly_target' | 'checkpoint';
  completed: boolean;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: GoalPriority;
  status: GoalStatus;
  deadline: string; // YYYY-MM-DD
  startDate: string; // YYYY-MM-DD
  measurementMode: 'milestones' | 'target';
  currentValue: number;
  targetValue: number;
  unit: string;
  milestones: GoalMilestone[];
  linkedHabitIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface RoutineStep {
  id: string;
  title: string;
  time: string; // HH:mm
  durationMinutes: number;
  habitId?: string;
  notes?: string;
}

export interface Routine {
  id: string;
  name: string;
  kind: 'morning' | 'evening' | 'study' | 'fitness' | 'work' | 'custom';
  description: string;
  daysOfWeek: number[]; // 0..6
  steps: RoutineStep[];
  /** date -> array of completed stepIds */
  completions: Record<string, string[]>;
  createdAt: string;
}

export interface Challenge {
  id: string;
  title: string;
  description: string;
  category: string;
  durationDays: number;
  startDate: string; // YYYY-MM-DD
  dailyRequirement: string;
  /** Array of YYYY-MM-DD dates checked in */
  completedDates: string[];
  archived: boolean;
  createdAt: string;
}

export type MoodLevel = 'energized' | 'calm' | 'focused' | 'neutral' | 'tired' | 'stressed';

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  content: string;
  mood: MoodLevel;
  habitReflection: string;
  goalReflection: string;
  observations: string;
  tags: string[];
  linkedHabitIds: string[];
  linkedGoalIds: string[];
  createdAt: string;
  updatedAt: string;
}

export type TimerMode = 'focus' | 'pomodoro' | 'short_break' | 'long_break' | 'custom';

export interface TimerSession {
  id: string;
  mode: TimerMode;
  label: string;
  durationSeconds: number;
  completedSeconds: number;
  completed: boolean;
  habitId?: string;
  goalId?: string;
  startedAt: string;
  endedAt: string;
  date: string; // YYYY-MM-DD
}

export interface Reminder {
  id: string;
  title: string;
  time: string; // HH:mm
  daysOfWeek: number[]; // 0..6
  habitId?: string;
  enabled: boolean;
  sound: boolean;
  notes?: string;
  lastTriggeredDate?: string;
}

export type DateFormatPreference = 'MMM d, yyyy' | 'yyyy-MM-dd' | 'dd/MM/yyyy' | 'MM/dd/yyyy';

export interface DashboardWidgetConfig {
  showTodayHabits: boolean;
  showStreaks: boolean;
  showGoals: boolean;
  showWeeklyProgress: boolean;
  showMonthlyStats: boolean;
  showRecentActivity: boolean;
}

export interface UserSettings {
  theme: 'light' | 'dark';
  accentVariant: 'plum' | 'lavender' | 'rose';
  weekStart: 0 | 1; // 0 = Sunday, 1 = Monday
  dateFormat: DateFormatPreference;
  categories: string[];
  notificationsEnabled: boolean;
  notificationSound: boolean;
  defaultPomodoroMinutes: number;
  defaultBreakMinutes: number;
  userName: string;
  dashboardWidgets: DashboardWidgetConfig;
}

export interface ActivityItem {
  id: string;
  timestamp: string;
  type: 'habit' | 'goal' | 'routine' | 'challenge' | 'timer' | 'journal';
  title: string;
  detail: string;
}

export interface BackupMeta {
  filename: string;
  createdAt: string;
  sizeBytes: number;
  habitCount: number;
  goalCount: number;
}

export interface SavedReportMeta {
  filename: string;
  type: 'weekly' | 'monthly' | 'habits' | 'goals';
  format: 'json' | 'csv';
  createdAt: string;
  sizeBytes: number;
}

export interface HabitForgeStore {
  version: number;
  settings: UserSettings;
  habits: Habit[];
  logs: HabitLog[];
  goals: Goal[];
  routines: Routine[];
  challenges: Challenge[];
  journal: JournalEntry[];
  timerSessions: TimerSession[];
  reminders: Reminder[];
  activities: ActivityItem[];
}

export type ModuleRoute =
  | 'landing'
  | 'dashboard'
  | 'tracker'
  | 'builder'
  | 'calendar'
  | 'streaks'
  | 'goals'
  | 'routines'
  | 'analytics'
  | 'timer'
  | 'challenges'
  | 'journal'
  | 'reminders'
  | 'reports'
  | 'settings';
