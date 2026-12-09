import React, { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { useHabitForge } from '../context/HabitForgeContext.tsx';
import {
  addDays,
  calculateChallengeProgress,
  formatDisplayDate,
} from '../engine/habitEngine.ts';

export const ChallengesView: React.FC = () => {
  const {
    store,
    todayKey,
    createChallenge,
    toggleChallengeDate,
    deleteChallenge,
    pushToast,
  } = useHabitForge();

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(store.settings.categories[0] ?? 'Personal growth');
  const [durationDays, setDurationDays] = useState<number>(21);
  const [startDate, setStartDate] = useState<string>(todayKey);
  const [dailyRequirement, setDailyRequirement] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      pushToast('Enter a challenge title.', 'warning');
      return;
    }
    createChallenge({
      title: title.trim(),
      description: description.trim(),
      category,
      durationDays: Math.max(3, Math.min(365, durationDays)),
      startDate,
      dailyRequirement: dailyRequirement.trim() || 'Complete daily commitment',
    });
    setTitle('');
    setDescription('');
    setDailyRequirement('');
    setShowForm(false);
  };

  return (
    <div className="space-y-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 bg-white dark:bg-[#25202C] border-b border-[#493B54]/12 dark:border-[#BCA9DC]/15">
        <p className="text-sm text-[#493B54]/75 dark:text-[#BCA9DC]/80">
          Run structured 7-day, 21-day, 30-day, or custom personal sprints and track each day’s participation.
        </p>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821] whitespace-nowrap w-fit"
        >
          <Plus className="h-3.5 w-3.5" />
          {showForm ? 'Close' : 'New Challenge'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
            Design Personal Challenge
          </h2>

          <div className="flex items-center gap-2 flex-wrap">
            {[7, 21, 30, 60].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDurationDays(d)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-colors ${
                  durationDays === d
                    ? 'bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821]'
                    : 'bg-[#E9E1F5]/75 text-[#493B54] dark:bg-[#352C40] dark:text-[#E9E1F5]'
                }`}
              >
                {d}-Day Preset
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                Challenge Name
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., 30-Day No Refined Sugar"
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                Daily Requirement
              </label>
              <input
                type="text"
                value={dailyRequirement}
                onChange={(e) => setDailyRequirement(e.target.value)}
                placeholder="e.g., 30 min uninterrupted practice"
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
              >
                {store.settings.categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                  Duration (Days)
                </label>
                <input
                  type="number"
                  min={3}
                  max={365}
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value) || 7)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                  Start Date
                </label>
                <input
