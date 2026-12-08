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

