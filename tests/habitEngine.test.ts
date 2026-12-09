import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  buildCsvFromRows,
  calculateChallengeProgress,
  calculateDailySummary,
  calculateGoalProgress,
  calculateHabitStats,
  computeAnalytics,
  diffDays,
  getDaysInMonth,
  isHabitScheduledOnDate,
  isLeapYear,
  validateStoreIntegrity,
} from '../src/engine/habitEngine.ts';
import { createSampleStore } from '../src/engine/seedData.ts';
import type { Challenge, Goal, Habit, HabitLog } from '../src/types/habitforge.ts';

const baseHabit = (overrides: Partial<Habit> = {}): Habit => ({
  id: 'h_test',
  name: 'Test Habit',
  description: '',
  category: 'Health',
  trackingType: 'boolean',
  targetValue: 1,
  unit: 'session',
  schedule: { type: 'daily' },
  startDate: '2026-01-01',
  color: '#493B54',
  archived: false,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  ...overrides,
});

describe('HabitForge Deterministic Calculation Engine', () => {
  it('handles leap years and calendar date boundaries without timezone drift', () => {
    assert.equal(isLeapYear(2024), true);
    assert.equal(isLeapYear(2025), false);
    assert.equal(isLeapYear(2000), true);
    assert.equal(isLeapYear(1900), false);
    assert.equal(getDaysInMonth(2024, 1), 29);
    assert.equal(getDaysInMonth(2026, 1), 28);
    assert.equal(addDays('2024-02-28', 1), '2024-02-29');
    assert.equal(addDays('2024-02-29', 1), '2024-03-01');
    assert.equal(diffDays('2024-02-28', '2024-03-01'), 2);
  });

  it('respects weekday schedules and preserves streaks across weekend rest days', () => {
    // 2026-06-05 is Friday, 2026-06-06 Sat (rest), 2026-06-07 Sun (rest), 2026-06-08 Mon
    const habit = baseHabit({
      schedule: { type: 'weekdays' },
      startDate: '2026-06-01',
    });

    assert.equal(isHabitScheduledOnDate(habit, '2026-06-05'), true);
    assert.equal(isHabitScheduledOnDate(habit, '2026-06-06'), false);
    assert.equal(isHabitScheduledOnDate(habit, '2026-06-07'), false);
    assert.equal(isHabitScheduledOnDate(habit, '2026-06-08'), true);

    const logs: HabitLog[] = [
      { id: '1', habitId: habit.id, date: '2026-06-04', completed: true, value: 1, note: '', updatedAt: '' },
      { id: '2', habitId: habit.id, date: '2026-06-05', completed: true, value: 1, note: '', updatedAt: '' },
      { id: '3', habitId: habit.id, date: '2026-06-08', completed: true, value: 1, note: '', updatedAt: '' },
    ];

    const stats = calculateHabitStats(habit, logs, '2026-06-08', 1);
    assert.equal(stats.currentStreak, 3);
    assert.equal(stats.longestStreak, 3);
    assert.equal(stats.totalCompletions, 3);
  });

  it('computes monthly_days and times_per_week schedules accurately', () => {
    const monthly = baseHabit({
      id: 'h_month',
      schedule: { type: 'monthly_days', daysOfMonth: [1, 15] },
      startDate: '2026-01-01',
    });
    assert.equal(isHabitScheduledOnDate(monthly, '2026-01-01'), true);
    assert.equal(isHabitScheduledOnDate(monthly, '2026-01-15'), true);
    assert.equal(isHabitScheduledOnDate(monthly, '2026-01-16'), false);

    const weekly = baseHabit({
      id: 'h_wk',
      schedule: { type: 'times_per_week', timesPerWeek: 2 },
      startDate: '2026-06-01', // Monday
    });
    const logs: HabitLog[] = [
      { id: 'w1', habitId: 'h_wk', date: '2026-06-01', completed: true, value: 1, note: '', updatedAt: '' },
      { id: 'w2', habitId: 'h_wk', date: '2026-06-03', completed: true, value: 1, note: '', updatedAt: '' },
      { id: 'w3', habitId: 'h_wk', date: '2026-06-09', completed: true, value: 1, note: '', updatedAt: '' },
      { id: 'w4', habitId: 'h_wk', date: '2026-06-11', completed: true, value: 1, note: '', updatedAt: '' },
    ];
    const stats = calculateHabitStats(weekly, logs, '2026-06-12', 1);
    assert.equal(stats.currentStreak, 2);
    assert.equal(stats.weeklyConsistency, 100);
  });

  it('calculates daily completion with partial quantitative progress and excludes archived habits', () => {
    const h1 = baseHabit({ id: 'h1', trackingType: 'boolean', targetValue: 1 });
    const h2 = baseHabit({ id: 'h2', trackingType: 'quantity', targetValue: 8, unit: 'glasses' });
    const h3 = baseHabit({ id: 'h3', archived: true });

    const logs: HabitLog[] = [
      { id: 'l1', habitId: 'h1', date: '2026-06-10', completed: true, value: 1, note: '', updatedAt: '' },
      { id: 'l2', habitId: 'h2', date: '2026-06-10', completed: false, value: 4, note: '', updatedAt: '' },
    ];

    const summary = calculateDailySummary([h1, h2, h3], logs, '2026-06-10');
    assert.equal(summary.scheduledCount, 2);
    assert.equal(summary.completedCount, 1);
    assert.equal(summary.completionPercentage, 75); // (1.0 + 0.5) / 2 = 75%
  });

  it('calculates goal progress for both milestone breakdown and measurable target modes', () => {
    const milestoneGoal: Goal = {
      id: 'g1',
      title: 'Read Book',
      description: '',
      category: 'Learning',
      priority: 'high',
      status: 'active',
      startDate: '2026-01-01',
      deadline: '2026-12-31',
      measurementMode: 'milestones',
      currentValue: 0,
      targetValue: 10,
      unit: 'chapters',
      linkedHabitIds: [],
      createdAt: '',
      updatedAt: '',
      milestones: [
        {
          id: 'm1',
          title: 'Part 1',
          completed: true,
          tasks: [
            { id: 't1', title: 'Ch 1', kind: 'task', completed: true },
            { id: 't2', title: 'Ch 2', kind: 'checkpoint', completed: true },
          ],
        },
        {
          id: 'm2',
          title: 'Part 2',
          completed: false,
          tasks: [
            { id: 't3', title: 'Ch 3', kind: 'daily_action', completed: false },
            { id: 't4', title: 'Ch 4', kind: 'weekly_target', completed: false },
          ],
        },
      ],
    };
    const p1 = calculateGoalProgress(milestoneGoal);
    assert.equal(p1.percentage, 50);
    assert.equal(p1.completedMilestones, 1);
    assert.equal(p1.totalSubtasks, 4);

    const targetGoal: Goal = {
      ...milestoneGoal,
      id: 'g2',
      measurementMode: 'target',
      currentValue: 75,
      targetValue: 100,
    };
    assert.equal(calculateGoalProgress(targetGoal).percentage, 75);
  });

  it('tracks personal challenge progress and validates store integrity + analytics + CSV', () => {
    const ch: Challenge = {
      id: 'ch1',
      title: '7-Day Sprint',
      description: '',
      category: 'Productivity',
      durationDays: 7,
      startDate: '2026-06-01',
      dailyRequirement: '1 hour',
      completedDates: ['2026-06-01', '2026-06-02', '2026-06-03', '2026-06-04'],
      archived: false,
      createdAt: '',
    };
    const chProg = calculateChallengeProgress(ch, '2026-06-04');
    assert.equal(chProg.completedCount, 4);
    assert.equal(chProg.percentage, 57);

    const sample = createSampleStore('2026-06-15');
    const integrity = validateStoreIntegrity(sample);
    assert.equal(integrity.valid, true);
    assert.ok(integrity.summary.habits >= 5);

    const analytics = computeAnalytics(sample.habits, sample.logs, '2026-06-15', 1, 14);
    assert.equal(analytics.dailySeries.length, 14);
    assert.equal(analytics.weeklySeries.length, 8);
    assert.equal(analytics.monthlySeries.length, 6);

    const csv = buildCsvFromRows(['Name', 'Score'], [['Morning "Hydration"', 92]]);
    assert.ok(csv.includes('"Morning ""Hydration""",92'));
  });
});
