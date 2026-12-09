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
