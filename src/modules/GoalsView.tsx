import React, { useMemo, useState } from 'react';
import { Archive, Check, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { useHabitForge } from '../context/HabitForgeContext.tsx';
import type { Goal, GoalPriority, GoalSubtask } from '../types/habitforge.ts';
import {
  addDays,
  calculateGoalProgress,
  formatDisplayDate,
  generateId,
} from '../engine/habitEngine.ts';

const SUBTASK_KIND_LABELS: Record<GoalSubtask['kind'], string> = {
  task: 'Task',
  daily_action: 'Daily Action',
  weekly_target: 'Weekly Target',
  checkpoint: 'Checkpoint',
};

export const GoalsView: React.FC = () => {
  const { store, todayKey, createGoal, updateGoal, deleteGoal, pushToast } = useHabitForge();

  const [statusFilter, setStatusFilter] = useState<'active' | 'completed' | 'archived'>('active');
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(
    () => store.goals[0]?.id ?? null
  );
  const [showCreateForm, setShowCreateForm] = useState(false);

  // New Goal Form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(store.settings.categories[0] ?? 'Personal growth');
  const [priority, setPriority] = useState<GoalPriority>('high');
  const [deadline, setDeadline] = useState(addDays(todayKey, 30));
  const [measurementMode, setMeasurementMode] = useState<'milestones' | 'target'>('milestones');
  const [targetValue, setTargetValue] = useState(100);
  const [unit, setUnit] = useState('units');

  // Breakdown Studio inputs
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [newMilestoneDue, setNewMilestoneDue] = useState(addDays(todayKey, 14));
  const [subtaskDrafts, setSubtaskDrafts] = useState<
    Record<string, { title: string; kind: GoalSubtask['kind'] }>
  >({});

  const filteredGoals = useMemo(
    () => store.goals.filter((g) => g.status === statusFilter),
    [store.goals, statusFilter]
  );

  const selectedGoal: Goal | null = useMemo(() => {
    const found = store.goals.find((g) => g.id === selectedGoalId);
    return found ?? filteredGoals[0] ?? null;
  }, [store.goals, selectedGoalId, filteredGoals]);

  const selectedProgress = selectedGoal ? calculateGoalProgress(selectedGoal) : null;

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      pushToast('Enter a goal title first.', 'warning');
      return;
    }
    const created = createGoal({
      title: title.trim(),
      description: description.trim(),
      category,
      priority,
      status: 'active',
      startDate: todayKey,
      deadline,
      measurementMode,
      currentValue: 0,
      targetValue: Math.max(1, targetValue),
      unit: unit.trim() || 'units',
      milestones: [],
      linkedHabitIds: [],
    });
    setSelectedGoalId(created.id);
    setStatusFilter('active');
    setTitle('');
    setDescription('');
    setShowCreateForm(false);
  };

  const handleAddMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGoal || !newMilestoneTitle.trim()) return;
    updateGoal(selectedGoal.id, {
      milestones: [
        ...selectedGoal.milestones,
        {
          id: generateId('ms'),
          title: newMilestoneTitle.trim(),
          dueDate: newMilestoneDue || undefined,
          completed: false,
          tasks: [],
        },
      ],
    });
    setNewMilestoneTitle('');
    pushToast('Milestone added to breakdown.', 'success');
  };

  const toggleMilestone = (milestoneId: string) => {
    if (!selectedGoal) return;
    updateGoal(selectedGoal.id, {
      milestones: selectedGoal.milestones.map((m) =>
        m.id === milestoneId
          ? {
              ...m,
              completed: !m.completed,
              completedAt: !m.completed ? todayKey : undefined,
              tasks: m.tasks.map((t) => ({ ...t, completed: !m.completed })),
            }
          : m
      ),
    });
  };

  const removeMilestone = (milestoneId: string) => {
    if (!selectedGoal) return;
    updateGoal(selectedGoal.id, {
      milestones: selectedGoal.milestones.filter((m) => m.id !== milestoneId),
    });
  };

  const addSubtask = (milestoneId: string) => {
    if (!selectedGoal) return;
    const draft = subtaskDrafts[milestoneId];
    if (!draft?.title.trim()) return;

    updateGoal(selectedGoal.id, {
      milestones: selectedGoal.milestones.map((m) =>
        m.id === milestoneId
          ? {
              ...m,
              completed: false,
              tasks: [
                ...m.tasks,
                {
                  id: generateId('st'),
                  title: draft.title.trim(),
                  kind: draft.kind ?? 'task',
                  completed: false,
                },
              ],
            }
          : m
      ),
    });
    setSubtaskDrafts((prev) => ({
      ...prev,
      [milestoneId]: { title: '', kind: draft.kind ?? 'task' },
    }));
  };

  const toggleSubtask = (milestoneId: string, subtaskId: string) => {
    if (!selectedGoal) return;
    updateGoal(selectedGoal.id, {
      milestones: selectedGoal.milestones.map((m) => {
        if (m.id !== milestoneId) return m;
        const nextTasks = m.tasks.map((t) =>
          t.id === subtaskId ? { ...t, completed: !t.completed } : t
        );
        const allDone = nextTasks.length > 0 && nextTasks.every((t) => t.completed);
        return { ...m, tasks: nextTasks, completed: allDone };
      }),
    });
  };

  const deleteSubtask = (milestoneId: string, subtaskId: string) => {
    if (!selectedGoal) return;
    updateGoal(selectedGoal.id, {
      milestones: selectedGoal.milestones.map((m) =>
        m.id === milestoneId
          ? { ...m, tasks: m.tasks.filter((t) => t.id !== subtaskId) }
          : m
      ),
    });
  };

  return (
    <div className="space-y-0">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 bg-white dark:bg-[#25202C] border-b border-[#493B54]/12 dark:border-[#BCA9DC]/15">
        <div className="flex items-center gap-1 p-1 bg-[#E9E1F5]/70 dark:bg-[#25202C] rounded-lg w-fit">
          {(['active', 'completed', 'archived'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                statusFilter === st
                  ? 'bg-white dark:bg-[#3A3045] text-[#302B34] dark:text-[#FFF9F0] shadow-xs'
                  : 'text-[#493B54]/75 dark:text-[#BCA9DC]/75'
              }`}
            >
              {st} ({store.goals.filter((g) => g.status === st).length})
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] hover:bg-[#302B34] dark:bg-[#BCA9DC] dark:text-[#1C1821] dark:hover:bg-[#E9E1F5] whitespace-nowrap w-fit"
        >
          <Plus className="h-3.5 w-3.5" />
          {showCreateForm ? 'Close Form' : 'New Goal'}
        </button>
      </div>

      {/* Collapsible New Goal Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateGoal}
          className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
            Define Measurable Goal
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                Goal Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Write and publish 12 technical essays"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                Description
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Why does this goal matter and what defines completion?"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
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
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as GoalPriority)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                  Deadline
                </label>
                <input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                Progress Mode
              </label>
              <select
                value={measurementMode}
                onChange={(e) =>
                  setMeasurementMode(e.target.value as 'milestones' | 'target')
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
              >
                <option value="milestones">Milestone & Action Breakdown</option>
                <option value="target">Measurable Numeric Target</option>
              </select>
            </div>
            {measurementMode === 'target' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                    Target Value
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={targetValue}
                    onChange={(e) => setTargetValue(Number(e.target.value) || 1)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                    Unit
                  </label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="km, chapters, USD"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
                  />
                </div>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-4 py-2 rounded-lg text-xs font-medium border border-[#493B54]/20 dark:border-[#BCA9DC]/25 text-[#493B54] dark:text-[#E9E1F5]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821]"
            >
              Create Goal
            </button>
          </div>
        </form>
      )}

      {/* Main Master-Detail Layout: Goal List (Left) + Goal Breakdown Studio (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl divide-y divide-[#493B54]/10 dark:divide-[#BCA9DC]/12">
          {filteredGoals.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">
              No {statusFilter} goals yet.
            </div>
          ) : (
            filteredGoals.map((goal) => {
              const prog = calculateGoalProgress(goal);
              const isSelected = selectedGoal?.id === goal.id;
              return (
                <button
                  key={goal.id}
                  type="button"
                  onClick={() => setSelectedGoalId(goal.id)}
                  className={`w-full text-left p-5 transition-colors ${
                    isSelected
                      ? 'bg-[#E9E1F5]/55 dark:bg-[#352C40]/70'
                      : 'hover:bg-[#FFF9F0] dark:hover:bg-[#2B2433]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="font-medium text-sm text-[#302B34] dark:text-[#FFF9F0]">
                      {goal.title}
                    </div>
                    <span className="font-mono text-xs font-semibold tabular-nums text-[#493B54] dark:text-[#BCA9DC] shrink-0">
                      {prog.percentage}%
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75 flex items-center gap-1.5 flex-wrap">
                    <span>{goal.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{goal.priority} priority</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {prog.isOverdue
                        ? `Overdue by ${Math.abs(prog.daysRemaining)}d`
                        : `${prog.daysRemaining}d left`}
                    </span>
                  </div>
                  <div className="mt-2.5 h-1.5 w-full rounded-full bg-[#F3DCE8] dark:bg-[#383044] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#493B54] dark:bg-[#BCA9DC]"
                      style={{ width: `${prog.percentage}%` }}
                    />
                  </div>
                </button>
              );
            })
          )}
        </section>

        {/* Right: Goal Breakdown Studio */}
        <section className="lg:col-span-7 bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
          {!selectedGoal || !selectedProgress ? (
            <div className="py-16 text-center text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">
              Select a goal on the left or create a new goal to open the Goal Breakdown Studio.
            </div>
          ) : (
            <div className="space-y-6">
              {/* Goal Header with Visual SVG Progress Ring */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
                <div className="flex items-start gap-4">
                  {/* Visual SVG Progress Ring */}
                  <svg className="h-16 w-16 shrink-0 -rotate-90" viewBox="0 0 64 64">
                    <circle
                      cx="32"
                      cy="32"
                      r="26"
                      fill="none"
                      stroke="currentColor"
                      className="text-[#E9E1F5] dark:text-[#383044]"
                      strokeWidth="6"
                    />
                    <circle
                      cx="32"
                      cy="32"
                      r="26"
                      fill="none"
                      stroke="currentColor"
                      className="text-[#493B54] dark:text-[#BCA9DC] transition-all duration-300"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={2 * Math.PI * 26}
                      strokeDashoffset={
                        2 * Math.PI * 26 * (1 - selectedProgress.percentage / 100)
                      }
                    />
                  </svg>

                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#302B34] dark:text-[#FFF9F0]">
                      {selectedGoal.title}
                    </h2>
                    {selectedGoal.description && (
                      <p className="mt-1 text-sm text-[#302B34]/75 dark:text-[#E9E1F5]/75">
                        {selectedGoal.description}
                      </p>
                    )}
                    <div className="mt-2 text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75 flex items-center gap-1.5 flex-wrap">
                      <span>{selectedGoal.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{selectedGoal.priority} priority</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Due {formatDisplayDate(selectedGoal.deadline, store.settings.dateFormat)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums font-semibold">
                        {selectedProgress.percentage}% complete
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {selectedGoal.status !== 'completed' ? (
                    <button
                      type="button"
                      onClick={() => updateGoal(selectedGoal.id, { status: 'completed' })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#E9E1F5] text-[#493B54] dark:bg-[#3A3045] dark:text-[#FFF9F0] hover:opacity-90 whitespace-nowrap"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Complete
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => updateGoal(selectedGoal.id, { status: 'active' })}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[#493B54]/20 dark:border-[#BCA9DC]/25 whitespace-nowrap"
                    >
                      Reopen
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      updateGoal(selectedGoal.id, {
                        status: selectedGoal.status === 'archived' ? 'active' : 'archived',
                      })
                    }
                    className="p-2 rounded-lg text-[#493B54] dark:text-[#BCA9DC] hover:bg-[#E9E1F5]/70 dark:hover:bg-[#352C40]"
                    title={selectedGoal.status === 'archived' ? 'Restore goal' : 'Archive goal'}
                  >
                    <Archive className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteGoal(selectedGoal.id)}
                    className="p-2 rounded-lg text-[#8F3A4B] dark:text-[#F3B0BE] hover:bg-[#F3DCE8]/70 dark:hover:bg-[#492A37]"
                    title="Delete goal"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Measurable Target Updater (if target mode) */}
              {selectedGoal.measurementMode === 'target' && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 px-4 rounded-xl bg-[#FFF9F0] dark:bg-[#1C1821] border border-[#493B54]/10 dark:border-[#BCA9DC]/12">
                  <div>
                    <div className="text-xs font-medium text-[#493B54]/75 dark:text-[#BCA9DC]/80">
                      Measurable Target Progress
                    </div>
                    <div className="text-sm font-mono tabular-nums font-semibold text-[#302B34] dark:text-[#FFF9F0] mt-0.5">
                      {selectedGoal.currentValue} / {selectedGoal.targetValue} {selectedGoal.unit}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      value={selectedGoal.currentValue}
                      onChange={(e) =>
                        updateGoal(selectedGoal.id, {
                          currentValue: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-28 px-3 py-1.5 text-sm font-mono tabular-nums rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-white dark:bg-[#25202C]"
                    />
                    <span className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">
                      {selectedGoal.unit}
                    </span>
                  </div>
                </div>
              )}

              {/* Breakdown Studio: Milestones & Action Checkpoints */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display text-sm font-semibold text-[#302B34] dark:text-[#FFF9F0]">
                    Goal Breakdown Studio · Milestones & Actions
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-[#493B54]/70 dark:text-[#BCA9DC]/75">
                    {selectedProgress.completedMilestones}/{selectedProgress.totalMilestones} milestones ·{' '}
                    {selectedProgress.completedSubtasks}/{selectedProgress.totalSubtasks} actions
                  </span>
                </div>

                {/* Add Milestone Form */}
                <form onSubmit={handleAddMilestone} className="flex flex-col sm:flex-row gap-2 mb-5">
                  <input
                    type="text"
                    value={newMilestoneTitle}
                    onChange={(e) => setNewMilestoneTitle(e.target.value)}
                    placeholder="Add a milestone checkpoint..."
                    className="flex-1 px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
                  />
                  <input
                    type="date"
                    value={newMilestoneDue}
                    onChange={(e) => setNewMilestoneDue(e.target.value)}
                    className="px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821] whitespace-nowrap"
                  >
                    Add Milestone
                  </button>
                </form>

                {selectedGoal.milestones.length === 0 ? (
                  <p className="py-6 text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">
                    Break this goal into milestones, daily actions, weekly targets, and checkpoints above.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {selectedGoal.milestones.map((ms, idx) => {
                      const draft = subtaskDrafts[ms.id] ?? { title: '', kind: 'task' as const };
                      return (
                        <div
                          key={ms.id}
                          className="pb-4 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12 last:border-b-0"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3">
                              <button
                                type="button"
                                onClick={() => toggleMilestone(ms.id)}
                                className={`mt-0.5 h-5 w-5 rounded border flex items-center justify-center shrink-0 ${
                                  ms.completed
                                    ? 'bg-[#493B54] border-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:border-[#BCA9DC] dark:text-[#1C1821]'
                                    : 'border-[#493B54]/35 dark:border-[#BCA9DC]/40'
                                }`}
                              >
                                {ms.completed && <Check className="h-3 w-3 stroke-[2.5]" />}
                              </button>
                              <div>
                                <div
                                  className={`text-sm font-semibold ${
                                    ms.completed
                                      ? 'line-through text-[#302B34]/50 dark:text-[#E9E1F5]/45'
                                      : 'text-[#302B34] dark:text-[#FFF9F0]'
                                  }`}
                                >
                                  0{idx + 1}. {ms.title}
                                </div>
                                {ms.dueDate && (
                                  <div className="text-xs font-mono tabular-nums text-[#493B54]/65 dark:text-[#BCA9DC]/70 mt-0.5">
                                    Target date: {formatDisplayDate(ms.dueDate, store.settings.dateFormat)}
                                  </div>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeMilestone(ms.id)}
                              className="p-1.5 rounded text-[#8F3A4B]/80 dark:text-[#F3B0BE]/80 hover:bg-[#F3DCE8]/60 dark:hover:bg-[#492A37]"
                              aria-label="Delete milestone"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {/* Subtasks (tasks / daily actions / weekly targets / checkpoints) */}
                          <ul className="mt-3 pl-8 space-y-2">
                            {ms.tasks.map((st) => (
                              <li
                                key={st.id}
                                className="flex items-center justify-between gap-2 text-sm"
                              >
                                <label className="flex items-center gap-2.5 cursor-pointer min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={st.completed}
                                    onChange={() => toggleSubtask(ms.id, st.id)}
                                    className="rounded accent-[#493B54] dark:accent-[#BCA9DC]"
                                  />
                                  <span
                                    className={`truncate ${
                                      st.completed
                                        ? 'line-through text-[#302B34]/50 dark:text-[#E9E1F5]/45'
                                        : 'text-[#302B34] dark:text-[#FFF9F0]'
                                    }`}
                                  >
                                    {st.title}
                                  </span>
                                  <span className="text-xs text-[#493B54]/60 dark:text-[#BCA9DC]/65 whitespace-nowrap">
                                    · {SUBTASK_KIND_LABELS[st.kind]}
                                  </span>
                                </label>
                                <button
                                  type="button"
                                  onClick={() => deleteSubtask(ms.id, st.id)}
                                  className="text-xs text-[#493B54]/50 hover:text-[#8F3A4B] dark:hover:text-[#F3B0BE] px-1"
                                  aria-label="Remove item"
                                >
                                  Remove
                                </button>
                              </li>
                            ))}
                          </ul>

                          {/* Add Subtask Inline */}
                          <div className="mt-3 pl-8 flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={draft.title}
                              onChange={(e) =>
                                setSubtaskDrafts((prev) => ({
                                  ...prev,
                                  [ms.id]: { ...draft, title: e.target.value },
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  addSubtask(ms.id);
                                }
                              }}
                              placeholder="Add task, daily action, weekly target, or checkpoint..."
                              className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-[#493B54]/15 dark:border-[#BCA9DC]/20 bg-[#FFF9F0] dark:bg-[#1C1821]"
                            />
                            <select
                              value={draft.kind}
                              onChange={(e) =>
                                setSubtaskDrafts((prev) => ({
                                  ...prev,
                                  [ms.id]: {
                                    ...draft,
                                    kind: e.target.value as GoalSubtask['kind'],
                                  },
                                }))
                              }
                              className="px-2.5 py-1.5 text-xs rounded-lg border border-[#493B54]/15 dark:border-[#BCA9DC]/20 bg-[#FFF9F0] dark:bg-[#1C1821]"
                            >
                              <option value="task">Task</option>
                              <option value="daily_action">Daily Action</option>
                              <option value="weekly_target">Weekly Target</option>
                              <option value="checkpoint">Checkpoint</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => addSubtask(ms.id)}
                              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#E9E1F5] text-[#493B54] dark:bg-[#3A3045] dark:text-[#FFF9F0] whitespace-nowrap"
                            >
                              Add Step
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
