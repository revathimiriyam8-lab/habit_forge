import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type {
  ActivityItem,
  BackupMeta,
  Challenge,
  Goal,
  Habit,
  HabitForgeStore,
  HabitLog,
  JournalEntry,
  ModuleRoute,
  Reminder,
  Routine,
  SavedReportMeta,
  TimerSession,
  UserSettings,
} from '../types/habitforge.ts';
import {
  generateId,
  getDayOfWeek,
  getTodayKey,
  validateStoreIntegrity,
} from '../engine/habitEngine.ts';
import { createSampleStore } from '../engine/seedData.ts';
import {
  ApiError,
  habitForgeApi,
  setAuthToken,
  type AuthUser,
  type IntegrityAuditResult,
} from '../api/habitforgeApi.ts';

const LOCAL_STORAGE_KEY = 'habitforge_offline_store_v1';

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'neutral' | 'success' | 'warning';
}

interface HabitForgeContextValue {
  store: HabitForgeStore;
  todayKey: string;
  loading: boolean;
  activeRoute: ModuleRoute;
  setActiveRoute: (route: ModuleRoute) => void;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  toasts: ToastMessage[];
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;

  // Local Zero-Database Authentication
  currentUser: AuthUser | null;
  isAuthenticated: boolean;
  hasLocalAccounts: boolean;
  authModalOpen: boolean;
  authModalReason: string;
  openAuthModal: (reason?: string, onSuccess?: () => void) => void;
  closeAuthModal: () => void;
  requireAuth: (action: () => void, reason?: string) => void;
  loginAccount: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  registerAccount: (
    name: string,
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  logoutAccount: () => Promise<void>;

  // Habits & Logs
  createHabit: (habit: Omit<Habit, 'id' | 'createdAt' | 'updatedAt'>) => Habit;
  updateHabit: (id: string, patch: Partial<Habit>) => void;
  toggleArchiveHabit: (id: string) => void;
  deleteHabit: (id: string) => void;
  upsertHabitLog: (
    habitId: string,
    date: string,
    update: { completed?: boolean; value?: number; note?: string }
  ) => void;
  toggleHabitCompletion: (habitId: string, date: string) => void;

  // Goals
  createGoal: (goal: Omit<Goal, 'id' | 'createdAt' | 'updatedAt'>) => Goal;
  updateGoal: (id: string, patch: Partial<Goal>) => void;
  deleteGoal: (id: string) => void;

  // Routines
  createRoutine: (routine: Omit<Routine, 'id' | 'createdAt' | 'completions'>) => Routine;
  updateRoutine: (id: string, patch: Partial<Routine>) => void;
  deleteRoutine: (id: string) => void;
  toggleRoutineStep: (routineId: string, stepId: string, date: string) => void;

  // Challenges
  createChallenge: (
    challenge: Omit<Challenge, 'id' | 'createdAt' | 'completedDates' | 'archived'>
  ) => Challenge;
  updateChallenge: (id: string, patch: Partial<Challenge>) => void;
  toggleChallengeDate: (challengeId: string, date: string) => void;
  deleteChallenge: (id: string) => void;

  // Journal
  createJournalEntry: (entry: Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'>) => JournalEntry;
  updateJournalEntry: (id: string, patch: Partial<JournalEntry>) => void;
  deleteJournalEntry: (id: string) => void;

  // Timer
  addTimerSession: (session: Omit<TimerSession, 'id'>) => void;
  deleteTimerSession: (id: string) => void;

  // Reminders
  createReminder: (rem: Omit<Reminder, 'id'>) => Reminder;
  updateReminder: (id: string, patch: Partial<Reminder>) => void;
  deleteReminder: (id: string) => void;

  // Settings & Persistence
  updateSettings: (patch: Partial<UserSettings>) => void;
  importStore: (payload: HabitForgeStore) => { ok: boolean; errors: string[] };
  resetToSampleData: () => void;
  clearAllUserData: () => void;

  // Backups, Reports & Integrity (Django -> HabitForgeData local JSON files)
  backups: BackupMeta[];
  savedReports: SavedReportMeta[];
  integrityAudit: IntegrityAuditResult | null;
  refreshBackups: () => Promise<void>;
  runIntegrityAudit: () => Promise<IntegrityAuditResult | null>;
  createBackup: () => Promise<boolean>;
  restoreBackup: (filename: string) => Promise<boolean>;
  saveReportSnapshot: (
    type: 'weekly' | 'monthly' | 'habits' | 'goals',
    format: 'json' | 'csv',
    content?: unknown
  ) => Promise<boolean>;
}

const HabitForgeContext = createContext<HabitForgeContextValue | null>(null);

function readLocalCache(): HabitForgeStore | null {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (validateStoreIntegrity(parsed).valid) {
      return parsed as HabitForgeStore;
    }
    return null;
  } catch {
    return null;
  }
}

export const HabitForgeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [todayKey, setTodayKey] = useState<string>(() => getTodayKey());
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayKey());
  const [activeRouteState, setActiveRouteState] = useState<ModuleRoute>('landing');
  const [store, setStore] = useState<HabitForgeStore>(() => readLocalCache() ?? createSampleStore());
  const [loading, setLoading] = useState<boolean>(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [backups, setBackups] = useState<BackupMeta[]>([]);
  const [savedReports, setSavedReports] = useState<SavedReportMeta[]>([]);
  const [integrityAudit, setIntegrityAudit] = useState<IntegrityAuditResult | null>(null);

  // Local Auth state (token kept strictly in JS memory inside habitforgeApi)
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const currentUserRef = useRef<AuthUser | null>(null);
  const [hasLocalAccounts, setHasLocalAccounts] = useState<boolean>(false);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authModalReason, setAuthModalReason] = useState<string>('');
  const pendingAuthActionRef = useRef<(() => void) | null>(null);

  const setAuthenticatedUser = useCallback((user: AuthUser | null) => {
    currentUserRef.current = user;
    setCurrentUser(user);
  }, []);

  const hydratedRef = useRef<boolean>(false);

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'neutral') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const openAuthModal = useCallback((reason?: string, onSuccess?: () => void) => {
    pendingAuthActionRef.current = onSuccess ?? null;
    setAuthModalReason(
      reason || 'Please sign in to your local HabitForge account to continue.'
    );
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    pendingAuthActionRef.current = null;
  }, []);

  const requireAuth = useCallback(
    (action: () => void, reason?: string) => {
      if (currentUserRef.current) {
        action();
      } else {
        openAuthModal(reason, action);
      }
    },
    [openAuthModal]
  );

  const setActiveRoute = useCallback(
    (route: ModuleRoute) => {
      if (route === 'landing') {
        setActiveRouteState('landing');
        return;
      }
      if (!currentUserRef.current) {
        openAuthModal('Sign in to open your HabitForge workspace.', () => {
          setActiveRouteState(route);
        });
        return;
      }
      setActiveRouteState(route);
    },
    [openAuthModal]
  );

  const handleBackendError = useCallback(
    (err: unknown, fallbackMessage: string) => {
      if (err instanceof ApiError && err.status === 401) {
        setAuthToken(null);
        setAuthenticatedUser(null);
        setActiveRouteState('landing');
        openAuthModal('Your session expired. Please sign in to save changes.');
        return;
      }
      if (err instanceof ApiError && err.status === 400) {
        const detail = err.details[0] ? ` ${err.details[0]}` : '';
        pushToast(`${err.message}${detail}`, 'warning');
        // Re-sync clean server state if backend rejected an invalid mutation
        habitForgeApi
          .getStore()
          .then((fresh) => {
            if (validateStoreIntegrity(fresh).valid) setStore(fresh);
          })
          .catch(() => {});
        return;
      }
      // Network/offline errors preserve local Browser LocalStorage state safely
      console.warn(fallbackMessage, err);
    },
    [pushToast, openAuthModal, setAuthenticatedUser]
  );

  // Keep todayKey fresh across midnight date boundaries
  useEffect(() => {
    const interval = window.setInterval(() => {
      const current = getTodayKey();
      setTodayKey((prev) => (prev !== current ? current : prev));
    }, 30000);
    return () => window.clearInterval(interval);
  }, []);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (store.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [store.settings.theme]);

  // Mirror state to Browser LocalStorage for uninterrupted offline-first resilience
  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(store));
    } catch {
      // ignore quota errors
    }
  }, [store]);

  const refreshBackups = useCallback(async () => {
    try {
      const [bJson, rJson] = await Promise.all([
        habitForgeApi.listBackups(),
        habitForgeApi.listReports(),
      ]);
      setBackups(bJson.backups ?? []);
      setSavedReports(rJson.reports ?? []);
    } catch {
      // Offline mode: retain cached lists
    }
  }, []);

  const runIntegrityAudit = useCallback(async (): Promise<IntegrityAuditResult | null> => {
    try {
      const audit = await habitForgeApi.getIntegrity();
      setIntegrityAudit(audit);
      return audit;
    } catch {
      return null;
    }
  }, []);

  // Hydrate initial store & local auth status from Django local JSON backend
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [remote, authStatus] = await Promise.all([
          habitForgeApi.getStore(),
          habitForgeApi.getAuthStatus().catch(() => null),
        ]);
        if (active && validateStoreIntegrity(remote).valid) {
          setStore(remote);
          try {
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(remote));
          } catch {
            // ignore quota
          }
        }
        if (active && authStatus) {
          setHasLocalAccounts(authStatus.hasAccounts);
          if (authStatus.authenticated && authStatus.user) {
            setAuthenticatedUser(authStatus.user);
          }
        }
      } catch {
        // Offline fallback: already hydrated from LocalStorage or sample dataset
      } finally {
        if (active) {
          hydratedRef.current = true;
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [setAuthenticatedUser]);

  // Load protected backups & integrity audit once authenticated
  useEffect(() => {
    if (!currentUser) return;
    refreshBackups();
    runIntegrityAudit();
  }, [currentUser, refreshBackups, runIntegrityAudit]);

  const loginAccount = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await habitForgeApi.login({ email, password });
        if (!res || typeof res.token !== 'string' || !res.user || typeof res.user.email !== 'string') {
          return {
            ok: false,
            error: 'Authentication server returned an unexpected response. Please try again.',
          };
        }
        const safeUser: AuthUser = {
          id: String(res.user.id || ''),
          name: String(res.user.name || email.split('@')[0] || 'Member'),
          email: String(res.user.email),
          createdAt: res.user.createdAt,
        };
        setAuthToken(res.token);
        setAuthenticatedUser(safeUser);
        setHasLocalAccounts(true);
        setAuthModalOpen(false);
        pushToast(`Welcome back, ${safeUser.name}.`, 'success');

        const pending = pendingAuthActionRef.current;
        pendingAuthActionRef.current = null;
        if (pending) {
          pending();
        }
        return { ok: true };
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : 'Unable to reach the local HabitForge server.';
        return { ok: false, error: msg };
      }
    },
    [pushToast, setAuthenticatedUser]
  );

  const registerAccount = useCallback(
    async (
      name: string,
      email: string,
      password: string
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await habitForgeApi.register({ name, email, password });
        if (!res || typeof res.token !== 'string' || !res.user || typeof res.user.email !== 'string') {
          return {
            ok: false,
            error: 'Authentication server returned an unexpected response. Please try again.',
          };
        }
        const displayName = String(res.user.name || name || 'Member');
        const safeUser: AuthUser = {
          id: String(res.user.id || ''),
          name: displayName,
          email: String(res.user.email),
          createdAt: res.user.createdAt,
        };
        setAuthToken(res.token);
        setAuthenticatedUser(safeUser);
        setHasLocalAccounts(true);
        setStore((prev) => ({
          ...prev,
          settings: { ...prev.settings, userName: displayName },
        }));
        setAuthModalOpen(false);
        pushToast(`Local account created for ${displayName}.`, 'success');

        const pending = pendingAuthActionRef.current;
        pendingAuthActionRef.current = null;
        if (pending) {
          pending();
        }
        return { ok: true };
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : 'Unable to create local account right now.';
        return { ok: false, error: msg };
      }
    },
    [pushToast, setAuthenticatedUser]
  );

  const logoutAccount = useCallback(async () => {
    try {
      await habitForgeApi.logout();
    } catch {
      // ignore network issues on logout
    }
    setAuthToken(null);
    setAuthenticatedUser(null);
    setBackups([]);
    setSavedReports([]);
    setIntegrityAudit(null);
    setActiveRouteState('landing');
    pushToast('Signed out of HabitForge.');
  }, [pushToast, setAuthenticatedUser]);

  // Live in-tab reminder scheduler (browser Notification API when open & permitted)
  useEffect(() => {
    const checkReminders = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const hhmm = `${hh}:${mm}`;
      const today = getTodayKey(now);
      const dow = getDayOfWeek(today);

      store.reminders.forEach((rem) => {
        if (!rem.enabled) return;
        if (!rem.daysOfWeek.includes(dow)) return;
        if (rem.time !== hhmm) return;
        if (rem.lastTriggeredDate === today) return;

        setStore((prev) => ({
          ...prev,
          reminders: prev.reminders.map((r) =>
            r.id === rem.id ? { ...r, lastTriggeredDate: today } : r
          ),
        }));
        habitForgeApi.updateReminder(rem.id, { lastTriggeredDate: today }).catch(() => {});

        pushToast(`Reminder: ${rem.title}`, 'neutral');

        if (
          store.settings.notificationsEnabled &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification('HabitForge Reminder', {
              body: rem.notes ? `${rem.title} — ${rem.notes}` : rem.title,
            });
          } catch {
            // ignore sandbox notification errors
          }
        }
      });
    };

    const timer = window.setInterval(checkReminders, 20000);
    return () => window.clearInterval(timer);
  }, [store.reminders, store.settings.notificationsEnabled, pushToast]);

  const appendActivity = (
    prev: HabitForgeStore,
    type: ActivityItem['type'],
    title: string,
    detail: string
  ): ActivityItem[] => {
    const item: ActivityItem = {
      id: generateId('act'),
      timestamp: new Date().toISOString(),
      type,
      title,
      detail,
    };
    return [item, ...prev.activities].slice(0, 40);
  };

  // --- Habits & Logs (connected to Django /api/habits/*) ---
  const createHabit = useCallback(
    (input: Omit<Habit, 'id' | 'createdAt' | 'updatedAt'>): Habit => {
      const now = new Date().toISOString();
      const habit: Habit = {
        ...input,
        id: generateId('hab'),
        createdAt: now,
        updatedAt: now,
      };
      setStore((prev) => ({
        ...prev,
        habits: [...prev.habits, habit],
        activities: appendActivity(prev, 'habit', `Created habit "${habit.name}"`, habit.category),
      }));
      habitForgeApi
        .createHabit(habit)
        .then(() => pushToast(`Habit "${habit.name}" saved.`, 'success'))
        .catch((err) => handleBackendError(err, 'Failed to sync habit creation'));
      return habit;
    },
    [pushToast, handleBackendError]
  );

  const updateHabit = useCallback(
    (id: string, patch: Partial<Habit>) => {
      setStore((prev) => ({
        ...prev,
        habits: prev.habits.map((h) =>
          h.id === id ? { ...h, ...patch, updatedAt: new Date().toISOString() } : h
        ),
      }));
      habitForgeApi
        .updateHabit(id, patch)
        .catch((err) => handleBackendError(err, 'Failed to sync habit update'));
    },
    [handleBackendError]
  );

  const toggleArchiveHabit = useCallback(
    (id: string) => {
      setStore((prev) => {
        const target = prev.habits.find((h) => h.id === id);
        if (!target) return prev;
        const nextArchived = !target.archived;
        return {
          ...prev,
          habits: prev.habits.map((h) =>
            h.id === id ? { ...h, archived: nextArchived, updatedAt: new Date().toISOString() } : h
          ),
          activities: appendActivity(
            prev,
            'habit',
            `${nextArchived ? 'Archived' : 'Restored'} "${target.name}"`,
            target.category
          ),
        };
      });
      habitForgeApi
        .toggleArchiveHabit(id)
        .then(() => pushToast('Habit archive status updated.'))
        .catch((err) => handleBackendError(err, 'Failed to sync habit archive toggle'));
    },
    [pushToast, handleBackendError]
  );

  const deleteHabit = useCallback(
    (id: string) => {
      setStore((prev) => {
        const target = prev.habits.find((h) => h.id === id);
        return {
          ...prev,
          habits: prev.habits.filter((h) => h.id !== id),
          logs: prev.logs.filter((l) => l.habitId !== id),
          activities: target
            ? appendActivity(prev, 'habit', `Deleted "${target.name}"`, 'Removed from tracker')
            : prev.activities,
        };
      });
      habitForgeApi
        .deleteHabit(id)
        .then(() => pushToast('Habit deleted.'))
        .catch((err) => handleBackendError(err, 'Failed to sync habit deletion'));
    },
    [pushToast, handleBackendError]
  );

  const upsertHabitLog = useCallback(
    (
      habitId: string,
      date: string,
      update: { completed?: boolean; value?: number; note?: string }
    ) => {
      setStore((prev) => {
        const habit = prev.habits.find((h) => h.id === habitId);
        if (!habit) return prev;

        const existingIdx = prev.logs.findIndex(
          (l) => l.habitId === habitId && l.date === date
        );
        const existing = existingIdx >= 0 ? prev.logs[existingIdx] : undefined;

        const nextValue =
          update.value !== undefined
            ? Math.max(0, update.value)
            : existing?.value ?? (update.completed ? habit.targetValue : 0);

        const nextCompleted =
          update.completed !== undefined
            ? update.completed
            : habit.trackingType === 'boolean'
            ? nextValue > 0
            : nextValue >= Math.max(habit.targetValue, 0.0001);

        const nextNote = update.note !== undefined ? update.note : existing?.note ?? '';
        const now = new Date().toISOString();

        const nextLog: HabitLog = {
          id: existing?.id ?? generateId('log'),
          habitId,
          date,
          completed: nextCompleted,
          value: nextValue,
          note: nextNote,
          updatedAt: now,
        };

        const nextLogs = [...prev.logs];
        if (existingIdx >= 0) {
          nextLogs[existingIdx] = nextLog;
        } else {
          nextLogs.push(nextLog);
        }

        const shouldLogActivity =
          update.completed !== undefined && update.completed !== existing?.completed;

        return {
          ...prev,
          logs: nextLogs,
          activities: shouldLogActivity
            ? appendActivity(
                prev,
                'habit',
                `${nextCompleted ? 'Completed' : 'Undid'} ${habit.name}`,
                habit.trackingType === 'boolean'
                  ? `Date: ${date}`
                  : `${nextValue}/${habit.targetValue} ${habit.unit} · ${date}`
              )
            : prev.activities,
        };
      });

      habitForgeApi
        .upsertHabitLog(habitId, { date, ...update })
        .catch((err) => handleBackendError(err, 'Failed to sync daily habit log'));
    },
    [handleBackendError]
  );

  const toggleHabitCompletion = useCallback(
    (habitId: string, date: string) => {
      const habit = store.habits.find((h) => h.id === habitId);
      if (!habit) return;
      const existing = store.logs.find((l) => l.habitId === habitId && l.date === date);
      const currentlyDone =
        existing &&
        (habit.trackingType === 'boolean'
          ? existing.completed
          : existing.completed || existing.value >= habit.targetValue);

      if (currentlyDone) {
        upsertHabitLog(habitId, date, { completed: false, value: 0 });
      } else {
        upsertHabitLog(habitId, date, {
          completed: true,
          value: habit.trackingType === 'boolean' ? 1 : habit.targetValue,
        });
      }
    },
    [store.habits, store.logs, upsertHabitLog]
  );

  // --- Goals (connected to Django /api/goals/*) ---
  const createGoal = useCallback(
    (input: Omit<Goal, 'id' | 'createdAt' | 'updatedAt'>): Goal => {
      const now = new Date().toISOString();
      const goal: Goal = {
        ...input,
        id: generateId('goal'),
        createdAt: now,
        updatedAt: now,
      };
      setStore((prev) => ({
        ...prev,
        goals: [goal, ...prev.goals],
        activities: appendActivity(prev, 'goal', `Created goal "${goal.title}"`, `Due ${goal.deadline}`),
      }));
      habitForgeApi
        .createGoal(goal)
        .then(() => pushToast(`Goal "${goal.title}" saved.`, 'success'))
        .catch((err) => handleBackendError(err, 'Failed to sync goal creation'));
      return goal;
    },
    [pushToast, handleBackendError]
  );

  const updateGoal = useCallback(
    (id: string, patch: Partial<Goal>) => {
      setStore((prev) => {
        const existing = prev.goals.find((g) => g.id === id);
        const nextGoals = prev.goals.map((g) =>
          g.id === id ? { ...g, ...patch, updatedAt: new Date().toISOString() } : g
        );
        const becameDone =
          existing && existing.status !== 'completed' && patch.status === 'completed';
        return {
          ...prev,
          goals: nextGoals,
          activities: becameDone
            ? appendActivity(prev, 'goal', `Achieved goal "${existing.title}"`, existing.category)
            : prev.activities,
        };
      });
      habitForgeApi
        .updateGoal(id, patch)
        .catch((err) => handleBackendError(err, 'Failed to sync goal update'));
    },
    [handleBackendError]
  );

  const deleteGoal = useCallback(
    (id: string) => {
      setStore((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== id),
      }));
      habitForgeApi
        .deleteGoal(id)
        .then(() => pushToast('Goal removed.'))
        .catch((err) => handleBackendError(err, 'Failed to sync goal deletion'));
    },
    [pushToast, handleBackendError]
  );

  // --- Routines (connected to Django /api/routines/*) ---
  const createRoutine = useCallback(
    (input: Omit<Routine, 'id' | 'createdAt' | 'completions'>): Routine => {
      const routine: Routine = {
        ...input,
        id: generateId('rt'),
        completions: {},
        createdAt: new Date().toISOString(),
      };
      setStore((prev) => ({
        ...prev,
        routines: [...prev.routines, routine],
        activities: appendActivity(
          prev,
          'routine',
          `Created routine "${routine.name}"`,
          `${routine.steps.length} steps`
        ),
      }));
      habitForgeApi
        .createRoutine(routine)
        .then(() => pushToast(`Routine "${routine.name}" saved.`, 'success'))
        .catch((err) => handleBackendError(err, 'Failed to sync routine creation'));
      return routine;
    },
    [pushToast, handleBackendError]
  );

  const updateRoutine = useCallback(
    (id: string, patch: Partial<Routine>) => {
      setStore((prev) => ({
        ...prev,
        routines: prev.routines.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      }));
      habitForgeApi
        .updateRoutine(id, patch)
        .catch((err) => handleBackendError(err, 'Failed to sync routine update'));
    },
    [handleBackendError]
  );

  const deleteRoutine = useCallback(
    (id: string) => {
      setStore((prev) => ({
        ...prev,
        routines: prev.routines.filter((r) => r.id !== id),
      }));
      habitForgeApi
        .deleteRoutine(id)
        .then(() => pushToast('Routine deleted.'))
        .catch((err) => handleBackendError(err, 'Failed to sync routine deletion'));
    },
    [pushToast, handleBackendError]
  );

  const toggleRoutineStep = useCallback(
    (routineId: string, stepId: string, date: string) => {
      setStore((prev) => {
        const routine = prev.routines.find((r) => r.id === routineId);
        if (!routine) return prev;
        const done = new Set(routine.completions[date] ?? []);
        if (done.has(stepId)) done.delete(stepId);
        else done.add(stepId);

        const nextRoutines = prev.routines.map((r) =>
          r.id === routineId
            ? { ...r, completions: { ...r.completions, [date]: Array.from(done) } }
            : r
        );

        const step = routine.steps.find((s) => s.id === stepId);
        let nextLogs = prev.logs;
        if (step?.habitId && done.has(stepId)) {
          const linkedHabit = prev.habits.find((h) => h.id === step.habitId);
          if (linkedHabit && linkedHabit.trackingType === 'boolean') {
            const exists = prev.logs.findIndex(
              (l) => l.habitId === linkedHabit.id && l.date === date
            );
            const logEntry: HabitLog = {
              id: exists >= 0 ? prev.logs[exists].id : generateId('log'),
              habitId: linkedHabit.id,
              date,
              completed: true,
              value: 1,
              note: exists >= 0 ? prev.logs[exists].note : `Completed via ${routine.name}`,
              updatedAt: new Date().toISOString(),
            };
            nextLogs = [...prev.logs];
            if (exists >= 0) nextLogs[exists] = logEntry;
            else nextLogs.push(logEntry);
          }
