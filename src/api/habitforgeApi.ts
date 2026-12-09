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
