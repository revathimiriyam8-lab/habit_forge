import type {
  BackupMeta,
  Challenge,
  Goal,
  Habit,
  HabitForgeStore,
  JournalEntry,
  Reminder,
  Routine,
  SavedReportMeta,
  TimerSession,
  UserSettings,
} from '../types/habitforge.ts';
import type { AnalyticsBundle } from '../engine/habitEngine.ts';

export class ApiError extends Error {
  status: number;
  details: string[];

  constructor(message: string, status: number, details: string[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export interface IntegrityAuditResult {
  valid: boolean;
  errors: string[];
  summary: {
    habits: number;
    logs: number;
    goals: number;
    routines: number;
    challenges: number;
    journal: number;
    timerSessions: number;
    reminders: number;
  };
  files: { file: string; exists: boolean; sizeBytes: number }[];
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt?: string;
}

export interface AuthStatusResponse {
  hasAccounts: boolean;
  authenticated: boolean;
  user: AuthUser | null;
}

// Keep Bearer token strictly in JS memory (never localStorage or sessionStorage)
let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const authHeaders: Record<string, string> = inMemoryAuthToken
    ? { Authorization: `Bearer ${inMemoryAuthToken}` }
    : {};

  const resp = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
      ...(init?.headers ?? {}),
    },
  });

  const text = await resp.text();
  let parsed: unknown = null;
  let invalidJson = false;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      invalidJson = true;
      parsed = { error: text };
    }
  }

  if (!resp.ok) {
    const errObj = (parsed && typeof parsed === 'object' ? parsed : {}) as {
      error?: string;
      details?: string[];
    };
    throw new ApiError(
      errObj.error || `Request failed with status ${resp.status}`,
      resp.status,
      Array.isArray(errObj.details) ? errObj.details : []
    );
  }

  if (invalidJson) {
    throw new ApiError('Server returned a non-JSON response. Please retry.', 502);
  }

  return parsed as T;
}

export const habitForgeApi = {
  // Local Zero-Database Authentication
  getAuthStatus: () => requestJson<AuthStatusResponse>('/api/auth/status'),
  register: (payload: { name: string; email: string; password: string }) =>
    requestJson<{ ok: boolean; token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    requestJson<{ ok: boolean; token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () =>
    requestJson<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),
  getMe: () => requestJson<{ authenticated: boolean; user: AuthUser }>('/api/auth/me'),

  // Store lifecycle
  getStore: () => requestJson<HabitForgeStore>('/api/store'),
  putStore: (store: HabitForgeStore) =>
    requestJson<{ ok: boolean; savedAt: string }>('/api/store', {
      method: 'PUT',
      body: JSON.stringify(store),
    }),
  resetStore: () =>
    requestJson<{ ok: boolean; store: HabitForgeStore }>('/api/store/reset', {
      method: 'POST',
    }),
  clearStore: () =>
    requestJson<{ ok: boolean; store: HabitForgeStore }>('/api/store/clear', {
      method: 'POST',
    }),

  // Habits & Daily Logs
  createHabit: (habit: Habit) =>
    requestJson<{ ok: boolean; habit: Habit }>('/api/habits', {
      method: 'POST',
      body: JSON.stringify(habit),
    }),
  updateHabit: (id: string, patch: Partial<Habit>) =>
    requestJson<{ ok: boolean; habit: Habit }>(`/api/habits/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  toggleArchiveHabit: (id: string) =>
    requestJson<{ ok: boolean; habit: Habit }>(`/api/habits/${encodeURIComponent(id)}/archive`, {
      method: 'POST',
    }),
  deleteHabit: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/habits/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  upsertHabitLog: (
    habitId: string,
    payload: { date: string; completed?: boolean; value?: number; note?: string }
  ) =>
    requestJson<{ ok: boolean }>(`/api/habits/${encodeURIComponent(habitId)}/logs`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Goals & Milestones
  createGoal: (goal: Goal) =>
    requestJson<{ ok: boolean; goal: Goal }>('/api/goals', {
      method: 'POST',
      body: JSON.stringify(goal),
    }),
  updateGoal: (id: string, patch: Partial<Goal>) =>
    requestJson<{ ok: boolean; goal: Goal }>(`/api/goals/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteGoal: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/goals/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Routines
  createRoutine: (routine: Routine) =>
    requestJson<{ ok: boolean; routine: Routine }>('/api/routines', {
      method: 'POST',
      body: JSON.stringify(routine),
    }),
  updateRoutine: (id: string, patch: Partial<Routine>) =>
    requestJson<{ ok: boolean; routine: Routine }>(`/api/routines/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteRoutine: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/routines/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  toggleRoutineStep: (routineId: string, stepId: string, date: string) =>
    requestJson<{ ok: boolean }>(`/api/routines/${encodeURIComponent(routineId)}/toggle-step`, {
      method: 'POST',
      body: JSON.stringify({ stepId, date }),
    }),

  // Challenges
  createChallenge: (challenge: Challenge) =>
    requestJson<{ ok: boolean; challenge: Challenge }>('/api/challenges', {
      method: 'POST',
      body: JSON.stringify(challenge),
    }),
  updateChallenge: (id: string, patch: Partial<Challenge>) =>
    requestJson<{ ok: boolean; challenge: Challenge }>(
      `/api/challenges/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    ),
  deleteChallenge: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/challenges/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  toggleChallengeDate: (challengeId: string, date: string) =>
    requestJson<{ ok: boolean }>(
      `/api/challenges/${encodeURIComponent(challengeId)}/toggle-date`,
      {
        method: 'POST',
        body: JSON.stringify({ date }),
      }
    ),

  // Journal
  createJournalEntry: (entry: JournalEntry) =>
    requestJson<{ ok: boolean; entry: JournalEntry }>('/api/journal', {
      method: 'POST',
      body: JSON.stringify(entry),
    }),
  updateJournalEntry: (id: string, patch: Partial<JournalEntry>) =>
    requestJson<{ ok: boolean; entry: JournalEntry }>(
      `/api/journal/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    ),
  deleteJournalEntry: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/journal/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Focus Timer
  createTimerSession: (session: TimerSession) =>
    requestJson<{ ok: boolean; session: TimerSession }>('/api/timer/sessions', {
      method: 'POST',
      body: JSON.stringify(session),
    }),
  deleteTimerSession: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/timer/sessions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Reminders
  createReminder: (reminder: Reminder) =>
    requestJson<{ ok: boolean; reminder: Reminder }>('/api/reminders', {
      method: 'POST',
      body: JSON.stringify(reminder),
    }),
  updateReminder: (id: string, patch: Partial<Reminder>) =>
    requestJson<{ ok: boolean; reminder: Reminder }>(
      `/api/reminders/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    ),
  deleteReminder: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/reminders/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Analytics & Reports (Django -> Flask Analytics Service)
  getAnalytics: (days: number, today: string) =>
    requestJson<AnalyticsBundle & { meanDailyPercentage?: number; medianDailyPercentage?: number }>(
      `/api/analytics?days=${encodeURIComponent(String(days))}&today=${encodeURIComponent(today)}`
    ),
  generateReport: (type: 'weekly' | 'monthly' | 'habits' | 'goals') =>
    requestJson<{ title: string; json: unknown; csv: string }>(
      `/api/reports/generate?type=${encodeURIComponent(type)}&format=json`
    ),
  listReports: () => requestJson<{ reports: SavedReportMeta[] }>('/api/reports'),
  saveReport: (type: 'weekly' | 'monthly' | 'habits' | 'goals', format: 'json' | 'csv', content?: unknown) =>
    requestJson<{ ok: boolean; filename: string; reports: SavedReportMeta[] }>('/api/reports', {
      method: 'POST',
      body: JSON.stringify({ type, format, content }),
    }),

  // Settings, Backups & Integrity
  updateSettings: (patch: Partial<UserSettings>) =>
    requestJson<{ ok: boolean; settings: UserSettings }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  listBackups: () => requestJson<{ backups: BackupMeta[] }>('/api/backups'),
  createBackup: () =>
    requestJson<{ ok: boolean; filename: string; backups: BackupMeta[] }>('/api/backups', {
      method: 'POST',
    }),
  restoreBackup: (filename: string) =>
    requestJson<{ ok: boolean; store: HabitForgeStore }>('/api/backups/restore', {
      method: 'POST',
      body: JSON.stringify({ filename }),
    }),
  getIntegrity: () => requestJson<IntegrityAuditResult>('/api/integrity'),
};
