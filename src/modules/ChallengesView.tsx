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
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
                />
              </div>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Notes or rules for your challenge"
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg text-xs font-medium border border-[#493B54]/20 dark:border-[#BCA9DC]/25"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821]"
            >
              Launch Challenge
            </button>
          </div>
        </form>
      )}

      {store.challenges.length === 0 ? (
        <div className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-12 text-center text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">
          No challenges yet. Start a 7-day, 21-day, or 30-day personal challenge above.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {store.challenges.map((ch) => {
            const prog = calculateChallengeProgress(ch, todayKey);
            const dayDates = Array.from({ length: ch.durationDays }, (_, i) =>
              addDays(ch.startDate, i)
            );
            const checkedSet = new Set(ch.completedDates);

            return (
              <section
                key={ch.id}
                className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
                        {ch.title}
                      </h3>
                      <div className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75 mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span>{ch.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{ch.durationDays} days</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {formatDisplayDate(ch.startDate, store.settings.dateFormat)} →{' '}
                          {formatDisplayDate(prog.endDate, store.settings.dateFormat)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteChallenge(ch.id)}
                      className="p-1.5 rounded text-[#8F3A4B] dark:text-[#F3B0BE] hover:bg-[#F3DCE8]/60 dark:hover:bg-[#492A37]"
                      aria-label={`Delete ${ch.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {ch.description && (
                    <p className="mt-2 text-xs text-[#302B34]/75 dark:text-[#E9E1F5]/75">
                      {ch.description}
                    </p>
                  )}

                  <div className="mt-3 text-xs text-[#493B54]/80 dark:text-[#BCA9DC]/85">
                    Daily rule: <span className="font-medium">{ch.dailyRequirement}</span>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-[#493B54]/70 dark:text-[#BCA9DC]/75">
                        {prog.isCompleted ? 'Challenge Completed' : `Day ${prog.elapsed} of ${ch.durationDays}`}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
                        {prog.completedCount}/{ch.durationDays} ({prog.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#E9E1F5] dark:bg-[#383044] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#493B54] dark:bg-[#BCA9DC] transition-all duration-300"
                        style={{ width: `${prog.percentage}%` }}
                      />
                    </div>
                  </div>

                  {/* Interactive Day Grid */}
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {dayDates.map((dk, idx) => {
                      const done = checkedSet.has(dk);
                      const isFuture = dk > todayKey;
                      const isToday = dk === todayKey;
                      return (
                        <button
                          key={dk}
                          type="button"
                          disabled={isFuture}
                          onClick={() => toggleChallengeDate(ch.id, dk)}
                          title={`Day ${idx + 1} (${dk})`}
                          className={`h-8 w-8 rounded-md text-xs font-mono tabular-nums flex items-center justify-center border transition-colors ${
                            done
                              ? 'bg-[#493B54] border-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:border-[#BCA9DC] dark:text-[#1C1821]'
                              : isFuture
                              ? 'border-dashed border-[#493B54]/15 dark:border-[#BCA9DC]/15 text-[#493B54]/30 dark:text-[#BCA9DC]/30'
                              : isToday
                              ? 'border-[#493B54] dark:border-[#BCA9DC] bg-[#E9E1F5]/70 dark:bg-[#352C40] text-[#302B34] dark:text-[#FFF9F0]'
                              : 'border-[#493B54]/15 dark:border-[#BCA9DC]/20 text-[#493B54]/70 dark:text-[#BCA9DC]/75 hover:bg-[#E9E1F5]/50'
                          }`}
                        >
                          {done ? <Check className="h-3.5 w-3.5 stroke-[2.5]" /> : idx + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
