import React, { useMemo, useState } from 'react';
import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from 'lucide-react';
import { useHabitForge } from '../context/HabitForgeContext.tsx';
import type {
  Habit,
  HabitFrequencyType,
  HabitTrackingType,
} from '../types/habitforge.ts';
import { calculateHabitStats, formatDisplayDate, formatShortWeekday } from '../engine/habitEngine.ts';

const PALETTE_SWATCHES = ['#493B54', '#6E5583', '#8E6DA8', '#A5809F', '#7D6891', '#5B4968', '#9C7C98'];

interface FormState {
  name: string;
  description: string;
  category: string;
  trackingType: HabitTrackingType;
  targetValue: number;
  unit: string;
  frequencyType: HabitFrequencyType;
  daysOfWeek: number[];
  timesPerWeek: number;
  daysOfMonthText: string;
  startDate: string;
  reminderTime: string;
  color: string;
}

export const HabitBuilderView: React.FC = () => {
  const {
    store,
    todayKey,
    createHabit,
    updateHabit,
    toggleArchiveHabit,
    deleteHabit,
    pushToast,
  } = useHabitForge();

  const blankForm = (): FormState => ({
    name: '',
    description: '',
    category: store.settings.categories[0] ?? 'Health',
    trackingType: 'boolean',
    targetValue: 1,
    unit: 'session',
    frequencyType: 'daily',
    daysOfWeek: [1, 3, 5],
    timesPerWeek: 3,
    daysOfMonthText: '1, 15',
    startDate: todayKey,
    reminderTime: '',
    color: PALETTE_SWATCHES[0],
  });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(blankForm);
  const [viewMode, setViewMode] = useState<'active' | 'archived'>('active');
  const [search, setSearch] = useState('');

  const startEdit = (habit: Habit) => {
    setEditingId(habit.id);
    setForm({
      name: habit.name,
      description: habit.description,
      category: habit.category,
      trackingType: habit.trackingType,
      targetValue: habit.targetValue,
      unit: habit.unit,
      frequencyType: habit.schedule.type,
      daysOfWeek: habit.schedule.daysOfWeek ?? [1, 3, 5],
      timesPerWeek: habit.schedule.timesPerWeek ?? 3,
      daysOfMonthText: (habit.schedule.daysOfMonth ?? [1, 15]).join(', '),
      startDate: habit.startDate,
      reminderTime: habit.reminderTime ?? '',
      color: habit.color,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = form.name.trim();
    if (!cleanName) {
      pushToast('Please enter a habit name.', 'warning');
      return;
    }

    const parsedMonthDays = form.daysOfMonthText
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !Number.isNaN(n) && n >= 1 && n <= 31);

    const schedule = {
      type: form.frequencyType,
      daysOfWeek: form.frequencyType === 'specific_days' ? form.daysOfWeek : undefined,
      timesPerWeek: form.frequencyType === 'times_per_week' ? form.timesPerWeek : undefined,
      daysOfMonth:
        form.frequencyType === 'monthly_days'
          ? parsedMonthDays.length > 0
            ? parsedMonthDays
            : [1]
          : undefined,
    };

    const payload = {
      name: cleanName,
      description: form.description.trim(),
      category: form.category,
      trackingType: form.trackingType,
      targetValue: form.trackingType === 'boolean' ? 1 : Math.max(1, Number(form.targetValue) || 1),
      unit: form.trackingType === 'boolean' ? 'session' : form.unit.trim() || 'units',
      schedule,
      startDate: form.startDate || todayKey,
      reminderTime: form.reminderTime || undefined,
      color: form.color,
      archived: false,
    };

    if (editingId) {
      updateHabit(editingId, payload);
      pushToast(`Updated "${cleanName}".`, 'success');
      setEditingId(null);
    } else {
      createHabit(payload);
    }
    setForm(blankForm());
  };

  const toggleDayOfWeek = (day: number) => {
    setForm((prev) => {
      const exists = prev.daysOfWeek.includes(day);
      const next = exists
        ? prev.daysOfWeek.filter((d) => d !== day)
        : [...prev.daysOfWeek, day].sort();
      return { ...prev, daysOfWeek: next.length > 0 ? next : [day] };
    });
  };

  const filteredHabits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.habits
      .filter((h) => (viewMode === 'archived' ? h.archived : !h.archived))
      .filter(
        (h) =>
          !q ||
          h.name.toLowerCase().includes(q) ||
          h.category.toLowerCase().includes(q) ||
          h.description.toLowerCase().includes(q)
      );
  }, [store.habits, viewMode, search]);

  const describeSchedule = (h: Habit): string => {
    switch (h.schedule.type) {
      case 'daily':
        return 'Every day';
      case 'weekdays':
        return 'Weekdays (Mon–Fri)';
      case 'weekends':
        return 'Weekends (Sat–Sun)';
      case 'specific_days':
        return (h.schedule.daysOfWeek ?? []).map(formatShortWeekday).join(', ');
      case 'times_per_week':
        return `${h.schedule.timesPerWeek ?? 3}x per week`;
      case 'monthly_days':
        return `Monthly on day ${(h.schedule.daysOfMonth ?? [1]).join(', ')}`;
      default:
        return 'Daily';
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Habit Creation / Edit Studio */}
      <section className="lg:col-span-5 bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
        <div className="flex items-center justify-between pb-4 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
          <h2 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
            {editingId ? 'Edit Habit' : 'Create New Habit'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(blankForm());
              }}
              className="text-xs font-medium text-[#493B54] dark:text-[#BCA9DC] hover:underline"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1.5">
              Habit Name
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Morning Stretching"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821] text-[#302B34] dark:text-[#FFF9F0] focus:outline-none focus:ring-2 focus:ring-[#493B54]/30 dark:focus:ring-[#BCA9DC]/40"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1.5">
              Description
            </label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Define what counts as complete so tracking stays objective."
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821] text-[#302B34] dark:text-[#FFF9F0] focus:outline-none focus:ring-2 focus:ring-[#493B54]/30 dark:focus:ring-[#BCA9DC]/40"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1.5">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821] text-[#302B34] dark:text-[#FFF9F0]"
              >
                {store.settings.categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1.5">
                Tracking Type
              </label>
              <select
                value={form.trackingType}
                onChange={(e) => {
                  const t = e.target.value as HabitTrackingType;
                  const unitDefaults: Record<HabitTrackingType, string> = {
                    boolean: 'session',
                    quantity: 'pages',
                    duration: 'min',
                    numeric: 'steps',
                  };
                  setForm({
                    ...form,
                    trackingType: t,
                    unit: unitDefaults[t],
                    targetValue: t === 'boolean' ? 1 : t === 'duration' ? 30 : t === 'numeric' ? 5000 : 10,
                  });
                }}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821] text-[#302B34] dark:text-[#FFF9F0]"
              >
                <option value="boolean">Simple Check-off</option>
                <option value="quantity">Quantity (glasses, pages)</option>
                <option value="duration">Duration (minutes)</option>
                <option value="numeric">Numeric Value (steps, words)</option>
              </select>
            </div>
          </div>

          {form.trackingType !== 'boolean' && (
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1.5">
                  Daily Target
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.targetValue}
                  onChange={(e) => setForm({ ...form, targetValue: Number(e.target.value) || 1 })}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821] text-[#302B34] dark:text-[#FFF9F0]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1.5">
                  Unit
                </label>
                <input
                  type="text"
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  placeholder="min, pages, glasses"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821] text-[#302B34] dark:text-[#FFF9F0]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1.5">
              Schedule & Rest Days
            </label>
            <select
              value={form.frequencyType}
              onChange={(e) =>
                setForm({ ...form, frequencyType: e.target.value as HabitFrequencyType })
              }
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821] text-[#302B34] dark:text-[#FFF9F0]"
            >
              <option value="daily">Daily (Every day)</option>
              <option value="weekdays">Weekdays (Mon–Fri, Sat/Sun rest)</option>
              <option value="weekends">Weekends (Sat–Sun)</option>
              <option value="specific_days">Specific Days of Week</option>
              <option value="times_per_week">Flexible Times per Week</option>
              <option value="monthly_days">Specific Days of Month</option>
            </select>
          </div>

          {form.frequencyType === 'specific_days' && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {[0, 1, 2, 3, 4, 5, 6].map((day) => {
                const active = form.daysOfWeek.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDayOfWeek(day)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821]'
                        : 'bg-[#E9E1F5]/70 text-[#493B54] dark:bg-[#352C40] dark:text-[#E9E1F5]'
                    }`}
                  >
                    {formatShortWeekday(day)}
                  </button>
                );
              })}
            </div>
          )}

          {form.frequencyType === 'times_per_week' && (
            <div>
              <label className="block text-xs text-[#493B54]/75 dark:text-[#BCA9DC]/80 mb-1">
                Weekly target count (1–7)
              </label>
              <input
                type="number"
                min={1}
                max={7}
                value={form.timesPerWeek}
                onChange={(e) =>
                  setForm({
                    ...form,
                    timesPerWeek: Math.max(1, Math.min(7, Number(e.target.value) || 1)),
                  })
                }
                className="w-28 px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
              />
            </div>
          )}

          {form.frequencyType === 'monthly_days' && (
            <div>
              <label className="block text-xs text-[#493B54]/75 dark:text-[#BCA9DC]/80 mb-1">
                Days of month (comma separated, e.g. 1, 10, 20)
              </label>
              <input
                type="text"
                value={form.daysOfMonthText}
                onChange={(e) => setForm({ ...form, daysOfMonthText: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
              />
            </div>
