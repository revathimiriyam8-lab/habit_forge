import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Plus, Trash2 } from 'lucide-react';
import { useHabitForge } from '../context/HabitForgeContext.tsx';
import type { Routine, RoutineStep } from '../types/habitforge.ts';
import { generateId } from '../engine/habitEngine.ts';

const ROUTINE_KINDS: { value: Routine['kind']; label: string }[] = [
  { value: 'morning', label: 'Morning Routine' },
  { value: 'evening', label: 'Evening Routine' },
  { value: 'study', label: 'Study Routine' },
  { value: 'fitness', label: 'Fitness Routine' },
  { value: 'work', label: 'Work Routine' },
  { value: 'custom', label: 'Custom Routine' },
];

export const RoutinesView: React.FC = () => {
  const {
    store,
    todayKey,
    createRoutine,
    updateRoutine,
    deleteRoutine,
    toggleRoutineStep,
    pushToast,
  } = useHabitForge();

  const [selectedId, setSelectedId] = useState<string | null>(
    () => store.routines[0]?.id ?? null
  );
  const [creating, setCreating] = useState(false);

  // Create Routine Form
  const [name, setName] = useState('');
  const [kind, setKind] = useState<Routine['kind']>('morning');
  const [description, setDescription] = useState('');

  // Add Step Form
  const [stepTitle, setStepTitle] = useState('');
  const [stepTime, setStepTime] = useState('08:00');
  const [stepDuration, setStepDuration] = useState(15);
  const [stepHabitId, setStepHabitId] = useState('');

  const selectedRoutine = useMemo(
    () => store.routines.find((r) => r.id === selectedId) ?? store.routines[0] ?? null,
    [store.routines, selectedId]
  );

  const activeHabits = useMemo(
    () => store.habits.filter((h) => !h.archived),
    [store.habits]
  );

  const handleCreateRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      pushToast('Enter a routine name.', 'warning');
      return;
    }
    const created = createRoutine({
      name: name.trim(),
      kind,
      description: description.trim(),
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      steps: [],
    });
    setSelectedId(created.id);
    setName('');
    setDescription('');
    setCreating(false);
  };

  const handleAddStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoutine || !stepTitle.trim()) return;
    const nextStep: RoutineStep = {
      id: generateId('rs'),
      title: stepTitle.trim(),
      time: stepTime || '08:00',
      durationMinutes: Math.max(1, stepDuration || 10),
      habitId: stepHabitId || undefined,
    };
    const nextSteps = [...selectedRoutine.steps, nextStep].sort((a, b) =>
      a.time.localeCompare(b.time)
    );
    updateRoutine(selectedRoutine.id, { steps: nextSteps });
    setStepTitle('');
    setStepHabitId('');
  };

  const moveStep = (index: number, delta: -1 | 1) => {
    if (!selectedRoutine) return;
    const target = index + delta;
    if (target < 0 || target >= selectedRoutine.steps.length) return;
    const arr = [...selectedRoutine.steps];
    const [item] = arr.splice(index, 1);
    arr.splice(target, 0, item);
    updateRoutine(selectedRoutine.id, { steps: arr });
  };

  const removeStep = (stepId: string) => {
    if (!selectedRoutine) return;
    updateRoutine(selectedRoutine.id, {
      steps: selectedRoutine.steps.filter((s) => s.id !== stepId),
    });
  };

  return (
    <div className="space-y-0">
      <div className="flex items-center justify-between gap-4 px-6 py-4 bg-white dark:bg-[#25202C] border-b border-[#493B54]/12 dark:border-[#BCA9DC]/15">
        <p className="text-sm text-[#493B54]/75 dark:text-[#BCA9DC]/80">
          Sequence habits and daily actions into repeatable morning, evening, study, fitness, or work systems.
        </p>
        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821] whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          {creating ? 'Close' : 'New Routine'}
        </button>
      </div>

      {creating && (
        <form
          onSubmit={handleCreateRoutine}
          className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <div>
            <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
              Routine Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Focused Study Block"
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
              Type
            </label>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as Routine['kind'])}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
            >
              {ROUTINE_KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
              Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Goal of this routine"
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
            />
          </div>
          <div className="md:col-span-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-4 py-2 rounded-lg text-xs font-medium border border-[#493B54]/20 dark:border-[#BCA9DC]/25"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821]"
            >
              Save Routine
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Routine Selector List */}
        <section className="lg:col-span-4 bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl divide-y divide-[#493B54]/10 dark:divide-[#BCA9DC]/12">
          {store.routines.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">
              No routines created yet.
            </div>
          ) : (
            store.routines.map((rt) => {
              const doneToday = (rt.completions[todayKey] ?? []).length;
              const totalMin = rt.steps.reduce((s, st) => s + st.durationMinutes, 0);
              const pct = rt.steps.length > 0 ? Math.round((doneToday / rt.steps.length) * 100) : 0;
              const isSelected = selectedRoutine?.id === rt.id;

              return (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => setSelectedId(rt.id)}
                  className={`w-full text-left p-5 transition-colors ${
                    isSelected
                      ? 'bg-[#E9E1F5]/55 dark:bg-[#352C40]/70'
                      : 'hover:bg-[#FFF9F0] dark:hover:bg-[#2B2433]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm text-[#302B34] dark:text-[#FFF9F0]">
                      {rt.name}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-[#493B54] dark:text-[#BCA9DC]">
                      {doneToday}/{rt.steps.length}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75 capitalize">
                    {rt.kind} · {totalMin} min total
                  </div>
                  <div className="mt-2.5 h-1.5 w-full rounded-full bg-[#E9E1F5] dark:bg-[#383044] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#493B54] dark:bg-[#BCA9DC]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })
          )}
        </section>

        {/* Routine Sequencer & Today Checklist */}
        <section className="lg:col-span-8 bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
          {!selectedRoutine ? (
            <div className="py-12 text-center text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">
              Select or create a routine to organize timed steps.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#302B34] dark:text-[#FFF9F0]">
                    {selectedRoutine.name}
                  </h2>
                  <p className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75 mt-1">
                    {selectedRoutine.description || 'Ordered sequence of timed actions'} ·{' '}
                    <span className="font-mono tabular-nums">
                      {selectedRoutine.steps.reduce((s, st) => s + st.durationMinutes, 0)} min
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteRoutine(selectedRoutine.id)}
                  className="p-2 rounded-lg text-[#8F3A4B] dark:text-[#F3B0BE] hover:bg-[#F3DCE8]/70 dark:hover:bg-[#492A37]"
                  title="Delete routine"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {/* Steps List */}
              {selectedRoutine.steps.length === 0 ? (
                <p className="py-6 text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">
                  No steps yet. Add the first timed block below.
                </p>
              ) : (
                <ol className="divide-y divide-[#493B54]/10 dark:divide-[#BCA9DC]/12">
                  {selectedRoutine.steps.map((step, idx) => {
                    const checked = (selectedRoutine.completions[todayKey] ?? []).includes(step.id);
                    const linkedHabit = activeHabits.find((h) => h.id === step.habitId);

                    return (
                      <li key={step.id} className="py-3.5 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => toggleRoutineStep(selectedRoutine.id, step.id, todayKey)}
                            className={`h-6 w-6 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                              checked
                                ? 'bg-[#493B54] border-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:border-[#BCA9DC] dark:text-[#1C1821]'
                                : 'border-[#493B54]/30 dark:border-[#BCA9DC]/35'
                            }`}
                          >
                            {checked && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                          </button>

                          <span className="font-mono text-xs tabular-nums text-[#493B54]/80 dark:text-[#BCA9DC]/85 w-12 shrink-0">
                            {step.time}
                          </span>

                          <div className="min-w-0">
                            <div
                              className={`text-sm font-medium truncate ${
                                checked
                                  ? 'line-through text-[#302B34]/50 dark:text-[#E9E1F5]/45'
                                  : 'text-[#302B34] dark:text-[#FFF9F0]'
                              }`}
                            >
                              {step.title}
                            </div>
                            <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70">
                              <span className="font-mono tabular-nums">{step.durationMinutes} min</span>
                              {linkedHabit && <span> · Linked to {linkedHabit.name}</span>}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveStep(idx, -1)}
                            className="p-1.5 rounded text-[#493B54] dark:text-[#BCA9DC] hover:bg-[#E9E1F5]/70 dark:hover:bg-[#352C40] disabled:opacity-30"
                            aria-label="Move step up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === selectedRoutine.steps.length - 1}
                            onClick={() => moveStep(idx, 1)}
                            className="p-1.5 rounded text-[#493B54] dark:text-[#BCA9DC] hover:bg-[#E9E1F5]/70 dark:hover:bg-[#352C40] disabled:opacity-30"
                            aria-label="Move step down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeStep(step.id)}
                            className="p-1.5 rounded text-[#8F3A4B] dark:text-[#F3B0BE] hover:bg-[#F3DCE8]/60 dark:hover:bg-[#492A37]"
                            aria-label="Remove step"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}

              {/* Add Step Form */}
              <form
                onSubmit={handleAddStep}
                className="pt-4 border-t border-[#493B54]/10 dark:border-[#BCA9DC]/12 grid grid-cols-1 sm:grid-cols-12 gap-2.5"
              >
                <input
                  type="time"
                  value={stepTime}
                  onChange={(e) => setStepTime(e.target.value)}
                  className="sm:col-span-2 px-2.5 py-2 text-xs font-mono tabular-nums rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
                />
                <input
                  type="text"
                  value={stepTitle}
                  onChange={(e) => setStepTitle(e.target.value)}
                  placeholder="Step title (e.g., Prepare desk & water)"
                  className="sm:col-span-4 px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
                />
                <input
                  type="number"
                  min={1}
                  value={stepDuration}
                  onChange={(e) => setStepDuration(Number(e.target.value) || 5)}
                  className="sm:col-span-2 px-2.5 py-2 text-xs font-mono tabular-nums rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
                  title="Duration in minutes"
                />
                <select
                  value={stepHabitId}
                  onChange={(e) => setStepHabitId(e.target.value)}
                  className="sm:col-span-2 px-2 py-2 text-xs rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
                >
                  <option value="">No linked habit</option>
                  {activeHabits.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="sm:col-span-2 px-3 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821] whitespace-nowrap"
                >
                  Add Step
                </button>
              </form>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
