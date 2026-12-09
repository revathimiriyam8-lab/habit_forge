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
            </label>
            <textarea
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write freely — all journal entries remain strictly local in HabitForgeData/journal/."
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
              Habit Reflection
            </label>
            <textarea
              rows={2}
              value={habitReflection}
              onChange={(e) => setHabitReflection(e.target.value)}
              placeholder="Which habits felt effortless and what caused friction?"
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
              Goal Reflection
            </label>
            <textarea
              rows={2}
              value={goalReflection}
              onChange={(e) => setGoalReflection(e.target.value)}
              placeholder="Did today’s actions move your priority goals forward?"
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
              Personal Observations & Tags
            </label>
            <input
              type="text"
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              placeholder="Energy, sleep, environment observations..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821] mb-2"
            />
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="Tags (comma separated, e.g. focus, sleep, clarity)"
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
            />
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821]"
          >
            <Plus className="h-4 w-4" />
            {editingId ? 'Save Updated Entry' : 'Save Entry Locally'}
          </button>
        </form>
      </section>

      {/* Right: Searchable Local Journal History */}
      <section className="lg:col-span-7 bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search entries, reflections, tags..."
            className="flex-1 px-3 py-2 text-sm rounded-lg border border-[#493B54]/15 dark:border-[#BCA9DC]/20 bg-[#FFF9F0] dark:bg-[#1C1821]"
          />
          <select
            value={moodFilter}
            onChange={(e) => setMoodFilter(e.target.value as 'all' | MoodLevel)}
            className="px-3 py-2 text-xs rounded-lg border border-[#493B54]/15 dark:border-[#BCA9DC]/20 bg-[#FFF9F0] dark:bg-[#1C1821]"
          >
            <option value="all">All Moods</option>
            {MOODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">
            No journal entries match your search.
          </div>
        ) : (
          <div className="divide-y divide-[#493B54]/10 dark:divide-[#BCA9DC]/12 mt-1">
            {filteredEntries.map((entry) => (
              <article key={entry.id} className="py-5 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
                      {entry.title}
                    </h3>
                    <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70 mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono tabular-nums">
                        {formatDisplayDate(entry.date, store.settings.dateFormat)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">Mood: {entry.mood}</span>
                      {entry.tags.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{entry.tags.join(' / ')}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => loadForEdit(entry)}
                      className="p-1.5 rounded text-[#493B54] dark:text-[#BCA9DC] hover:bg-[#E9E1F5]/70 dark:hover:bg-[#352C40]"
                      aria-label="Edit journal entry"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteJournalEntry(entry.id)}
                      className="p-1.5 rounded text-[#8F3A4B] dark:text-[#F3B0BE] hover:bg-[#F3DCE8]/60 dark:hover:bg-[#492A37]"
                      aria-label="Delete journal entry"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {entry.content && (
                  <p className="text-sm leading-relaxed text-[#302B34]/85 dark:text-[#E9E1F5]/85">
                    {entry.content}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
                  {entry.habitReflection && (
                    <div className="p-3 rounded-lg bg-[#FFF9F0] dark:bg-[#1C1821] border border-[#493B54]/8 dark:border-[#BCA9DC]/10">
                      <div className="font-medium text-[#493B54] dark:text-[#BCA9DC] mb-1">
                        Habit Reflection
                      </div>
                      <p className="text-[#302B34]/80 dark:text-[#E9E1F5]/80">
                        {entry.habitReflection}
                      </p>
                    </div>
                  )}
                  {entry.goalReflection && (
                    <div className="p-3 rounded-lg bg-[#FFF9F0] dark:bg-[#1C1821] border border-[#493B54]/8 dark:border-[#BCA9DC]/10">
                      <div className="font-medium text-[#493B54] dark:text-[#BCA9DC] mb-1">
                        Goal Reflection
                      </div>
                      <p className="text-[#302B34]/80 dark:text-[#E9E1F5]/80">
                        {entry.goalReflection}
                      </p>
                    </div>
                  )}
                </div>

                {entry.observations && (
                  <p className="text-xs text-[#493B54]/75 dark:text-[#BCA9DC]/80">
                    Observation: {entry.observations}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
