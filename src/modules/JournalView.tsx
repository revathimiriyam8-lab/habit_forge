import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useHabitForge } from '../context/HabitForgeContext.tsx';
import type { JournalEntry, MoodLevel } from '../types/habitforge.ts';
import { formatDisplayDate } from '../engine/habitEngine.ts';

const MOODS: { value: MoodLevel; label: string }[] = [
  { value: 'energized', label: 'Energized' },
  { value: 'focused', label: 'Focused' },
  { value: 'calm', label: 'Calm' },
  { value: 'neutral', label: 'Neutral' },
  { value: 'tired', label: 'Tired' },
  { value: 'stressed', label: 'Stressed' },
];

export const JournalView: React.FC = () => {
  const {
    store,
    todayKey,
    createJournalEntry,
    updateJournalEntry,
    deleteJournalEntry,
    pushToast,
  } = useHabitForge();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(todayKey);
  const [title, setTitle] = useState('');
  const [mood, setMood] = useState<MoodLevel>('calm');
  const [content, setContent] = useState('');
  const [habitReflection, setHabitReflection] = useState('');
  const [goalReflection, setGoalReflection] = useState('');
  const [observations, setObservations] = useState('');
  const [tagsText, setTagsText] = useState('');

  const [search, setSearch] = useState('');
  const [moodFilter, setMoodFilter] = useState<'all' | MoodLevel>('all');

  const resetForm = () => {
    setEditingId(null);
    setDate(todayKey);
    setTitle('');
    setMood('calm');
    setContent('');
    setHabitReflection('');
    setGoalReflection('');
    setObservations('');
    setTagsText('');
  };

  const loadForEdit = (entry: JournalEntry) => {
    setEditingId(entry.id);
    setDate(entry.date);
    setTitle(entry.title);
    setMood(entry.mood);
    setContent(entry.content);
    setHabitReflection(entry.habitReflection);
    setGoalReflection(entry.goalReflection);
    setObservations(entry.observations);
    setTagsText(entry.tags.join(', '));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim()) {
      pushToast('Add a title or reflection note first.', 'warning');
      return;
    }

    const tags = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      date: date || todayKey,
      title: title.trim() || `Reflection · ${date || todayKey}`,
      content: content.trim(),
      mood,
      habitReflection: habitReflection.trim(),
      goalReflection: goalReflection.trim(),
      observations: observations.trim(),
      tags,
      linkedHabitIds: [],
      linkedGoalIds: [],
    };

    if (editingId) {
      updateJournalEntry(editingId, payload);
      pushToast('Journal entry updated.', 'success');
    } else {
      createJournalEntry(payload);
    }
    resetForm();
  };

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...store.journal]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((entry) => {
        if (moodFilter !== 'all' && entry.mood !== moodFilter) return false;
        if (!q) return true;
        return (
          entry.title.toLowerCase().includes(q) ||
          entry.content.toLowerCase().includes(q) ||
          entry.habitReflection.toLowerCase().includes(q) ||
          entry.goalReflection.toLowerCase().includes(q) ||
          entry.observations.toLowerCase().includes(q) ||
          entry.tags.some((t) => t.toLowerCase().includes(q))
        );
      });
  }, [store.journal, search, moodFilter]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Local Reflection Composer */}
      <section className="lg:col-span-5 bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
        <div className="flex items-center justify-between pb-4 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
          <h2 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
            {editingId ? 'Edit Journal Entry' : 'New Local Reflection'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-[#493B54] dark:text-[#BCA9DC] hover:underline"
            >
              Cancel
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                Mood Note
              </label>
              <select
                value={mood}
                onChange={(e) => setMood(e.target.value as MoodLevel)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
              >
                {MOODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Summarize today’s theme..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
              Daily Journal Entry
