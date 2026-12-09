import React, { useState } from 'react';
import { Bell, Plus, Trash2 } from 'lucide-react';
import { useHabitForge } from '../context/HabitForgeContext.tsx';
import { formatShortWeekday } from '../engine/habitEngine.ts';

export const RemindersView: React.FC = () => {
  const {
    store,
    createReminder,
    updateReminder,
    deleteReminder,
    updateSettings,
    pushToast,
  } = useHabitForge();

  const [title, setTitle] = useState('');
  const [time, setTime] = useState('08:30');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [habitId, setHabitId] = useState('');
  const [notes, setNotes] = useState('');
  const [permissionState, setPermissionState] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const toggleDay = (d: number) => {
    setDaysOfWeek((prev) => {
      const next = prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort();
      return next.length > 0 ? next : [d];
    });
  };

  const requestNotificationPermission = async () => {
    if (typeof Notification === 'undefined') {
      pushToast('Browser Notifications API is not supported in this browser.', 'warning');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setPermissionState(perm);
      if (perm === 'granted') {
        updateSettings({ notificationsEnabled: true });
        pushToast('Browser notifications enabled while HabitForge is open.', 'success');
      } else {
        updateSettings({ notificationsEnabled: false });
        pushToast('Notification permission was not granted.', 'warning');
      }
    } catch {
      pushToast('Unable to request notification permission in this context.', 'warning');
    }
  };

  const triggerTestNotification = () => {
    pushToast('Test Reminder: Take a calm breath and review today’s habits.');
    if (
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted' &&
      store.settings.notificationsEnabled
    ) {
      try {
        new Notification('HabitForge Reminder', {
          body: 'Test notification — active reminders fire while this tab stays open.',
        });
      } catch {
        // ignore sandbox block
      }
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      pushToast('Enter a reminder title.', 'warning');
      return;
    }
    createReminder({
      title: title.trim(),
      time,
      daysOfWeek,
      habitId: habitId || undefined,
      enabled: true,
      sound: store.settings.notificationSound,
      notes: notes.trim() || undefined,
    });
    setTitle('');
    setNotes('');
    setHabitId('');
  };

  const activeHabits = store.habits.filter((h) => !h.archived);

  return (
    <div className="space-y-6">
      {/* Notification Permission & Honest Capabilities Panel */}
      <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="max-w-2xl">
          <h2 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
            Browser Notification Preferences
          </h2>
          <p className="text-xs text-[#493B54]/75 dark:text-[#BCA9DC]/80 mt-1 leading-relaxed">
            When browser permission is granted, HabitForge triggers local system notifications and in-app reminders at your scheduled times while the application tab is open. Notifications cannot fire when the browser is completely closed.
          </p>
          <div className="mt-2 text-xs font-mono text-[#493B54]/80 dark:text-[#BCA9DC]/85">
            Permission status: <span className="capitalize">{permissionState}</span> · In-app alerts:{' '}
            {store.settings.notificationsEnabled ? 'Enabled' : 'Paused'}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          {permissionState !== 'granted' ? (
            <button
              type="button"
              onClick={requestNotificationPermission}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821] whitespace-nowrap"
            >
              Enable Browser Notifications
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                updateSettings({ notificationsEnabled: !store.settings.notificationsEnabled })
              }
              className="px-4 py-2 rounded-lg text-xs font-medium border border-[#493B54]/20 dark:border-[#BCA9DC]/25 text-[#493B54] dark:text-[#E9E1F5] whitespace-nowrap"
            >
              {store.settings.notificationsEnabled ? 'Pause Notifications' : 'Resume Notifications'}
            </button>
          )}
          <button
            type="button"
            onClick={triggerTestNotification}
            className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#E9E1F5] text-[#493B54] dark:bg-[#352C40] dark:text-[#E9E1F5] whitespace-nowrap"
          >
            Send Test Alert
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Create Reminder Form */}
        <section className="lg:col-span-5 bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0] pb-4 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
            Create Daily Reminder
          </h3>

          <form onSubmit={handleCreate} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                Reminder Label
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Afternoon Hydration Check"
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                  Time
                </label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                  Linked Habit
                </label>
                <select
                  value={habitId}
                  onChange={(e) => setHabitId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
                >
                  <option value="">General reminder</option>
                  {activeHabits.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1.5">
                Active Days
              </label>
              <div className="flex items-center gap-1.5 flex-wrap">
                {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      daysOfWeek.includes(d)
                        ? 'bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821]'
                        : 'bg-[#E9E1F5]/75 text-[#493B54] dark:bg-[#352C40] dark:text-[#E9E1F5]'
                    }`}
                  >
                    {formatShortWeekday(d)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                Cue / Note
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional prompt to display with the reminder"
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821]"
            >
              <Plus className="h-4 w-4" />
              Schedule Reminder
            </button>
          </form>
        </section>

        {/* Scheduled Reminders List */}
        <section className="lg:col-span-7 bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
          <div className="flex items-center justify-between pb-4 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
            <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
              Configured Reminders ({store.reminders.length})
            </h3>
            <Bell className="h-4 w-4 text-[#493B54]/55 dark:text-[#BCA9DC]/65" />
          </div>

          {store.reminders.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">
              No reminders configured yet.
            </div>
          ) : (
            <ul className="divide-y divide-[#493B54]/10 dark:divide-[#BCA9DC]/12 mt-1">
              {[...store.reminders]
                .sort((a, b) => a.time.localeCompare(b.time))
                .map((rem) => {
                  const linkedHabit = activeHabits.find((h) => h.id === rem.habitId);
                  return (
                    <li key={rem.id} className="py-4 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        <span className="font-mono text-lg font-semibold tabular-nums text-[#493B54] dark:text-[#BCA9DC] w-14 shrink-0">
                          {rem.time}
                        </span>
                        <div className="min-w-0">
                          <div
                            className={`text-sm font-medium truncate ${
                              rem.enabled
                                ? 'text-[#302B34] dark:text-[#FFF9F0]'
                                : 'text-[#302B34]/45 dark:text-[#E9E1F5]/45'
                            }`}
                          >
                            {rem.title}
                          </div>
                          <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70 mt-0.5">
                            {rem.daysOfWeek.length === 7
                              ? 'Every day'
                              : rem.daysOfWeek.map(formatShortWeekday).join(', ')}
                            {linkedHabit && ` · ${linkedHabit.name}`}
                            {rem.notes && ` · ${rem.notes}`}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateReminder(rem.id, { enabled: !rem.enabled })}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                            rem.enabled
                              ? 'bg-[#E9E1F5] text-[#493B54] dark:bg-[#3A3045] dark:text-[#FFF9F0]'
                              : 'border border-[#493B54]/20 dark:border-[#BCA9DC]/25 text-[#493B54]/60 dark:text-[#BCA9DC]/60'
                          }`}
                        >
                          {rem.enabled ? 'Active' : 'Off'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteReminder(rem.id)}
                          className="p-1.5 rounded text-[#8F3A4B] dark:text-[#F3B0BE] hover:bg-[#F3DCE8]/60 dark:hover:bg-[#492A37]"
                          aria-label={`Delete reminder ${rem.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
