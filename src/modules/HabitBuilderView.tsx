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
