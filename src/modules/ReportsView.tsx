import React, { useMemo, useState } from 'react';
import { Download, Printer, Save } from 'lucide-react';
import { useHabitForge } from '../context/HabitForgeContext.tsx';
import {
  buildCsvFromRows,
  calculateGoalProgress,
  computeAnalytics,
  formatDisplayDate,
} from '../engine/habitEngine.ts';

type ReportKind = 'weekly' | 'monthly' | 'habits' | 'goals';

export const ReportsView: React.FC = () => {
  const { store, todayKey, savedReports, saveReportSnapshot, pushToast } = useHabitForge();
  const [reportType, setReportType] = useState<ReportKind>('weekly');

  const analytics30 = useMemo(
    () =>
      computeAnalytics(
        store.habits,
        store.logs,
        todayKey,
        store.settings.weekStart,
        30
      ),
    [store.habits, store.logs, todayKey, store.settings.weekStart]
  );

  const weeklyRows = useMemo(() => analytics30.dailySeries.slice(-7), [analytics30]);
  const goalRows = useMemo(
    () =>
      store.goals.map((goal) => ({
        goal,
        progress: calculateGoalProgress(goal),
      })),
    [store.goals]
  );

  const buildReportData = () => {
    const generatedAt = new Date().toISOString();
    switch (reportType) {
      case 'weekly': {
        const scheduled = weeklyRows.reduce((s, d) => s + d.scheduled, 0);
        const completed = weeklyRows.reduce((s, d) => s + d.completed, 0);
        const rate = scheduled > 0 ? Math.round((completed / scheduled) * 100) : 0;
        const csv = buildCsvFromRows(
          ['Date', 'Label', 'Completed', 'Scheduled', 'Completion %'],
          weeklyRows.map((d) => [d.date, d.label, d.completed, d.scheduled, d.percentage])
        );
        return {
          title: 'Weekly Progress Report (Last 7 Days)',
          json: { type: 'weekly', generatedAt, rate, completed, scheduled, days: weeklyRows },
          csv,
        };
      }
      case 'monthly': {
        const scheduled = analytics30.dailySeries.reduce((s, d) => s + d.scheduled, 0);
        const completed = analytics30.dailySeries.reduce((s, d) => s + d.completed, 0);
        const rate = scheduled > 0 ? Math.round((completed / scheduled) * 100) : 0;
        const csv = buildCsvFromRows(
          ['Date', 'Completed', 'Scheduled', 'Completion %'],
          analytics30.dailySeries.map((d) => [d.date, d.completed, d.scheduled, d.percentage])
        );
        return {
          title: 'Monthly Progress Report (Last 30 Days)',
          json: {
            type: 'monthly',
            generatedAt,
            rate,
            completed,
            scheduled,
            overallConsistency: analytics30.overallConsistency,
            days: analytics30.dailySeries,
          },
          csv,
        };
      }
      case 'habits': {
        const csv = buildCsvFromRows(
          [
            'Habit',
            'Category',
            'Schedule',
            'Current Streak',
            'Longest Streak',
            'Total Completions',
            'All-Time %',
            '7d %',
            '30d %',
            'Consistency Score',
          ],
          analytics30.habitComparisons.map(({ habit, stats }) => [
            habit.name,
            habit.category,
            habit.schedule.type,
            stats.currentStreak,
            stats.longestStreak,
            stats.totalCompletions,
            stats.completionRate,
            stats.weeklyConsistency,
            stats.monthlyConsistency,
            stats.consistencyScore,
          ])
        );
        return {
          title: 'Habit Performance Report',
          json: {
            type: 'habits',
            generatedAt,
            habits: analytics30.habitComparisons.map(({ habit, stats }) => ({
              id: habit.id,
              name: habit.name,
              category: habit.category,
              ...stats,
            })),
          },
          csv,
        };
      }
      case 'goals':
      default: {
        const csv = buildCsvFromRows(
          ['Goal', 'Category', 'Status', 'Priority', 'Deadline', 'Progress %', 'Milestones Done', 'Total Milestones'],
          goalRows.map(({ goal, progress }) => [
            goal.title,
            goal.category,
            goal.status,
            goal.priority,
            goal.deadline,
            progress.percentage,
            progress.completedMilestones,
            progress.totalMilestones,
          ])
        );
        return {
          title: 'Goal Achievement Report',
          json: {
            type: 'goals',
            generatedAt,
            goals: goalRows.map(({ goal, progress }) => ({
              id: goal.id,
              title: goal.title,
              category: goal.category,
              status: goal.status,
              priority: goal.priority,
              deadline: goal.deadline,
              ...progress,
            })),
          },
          csv,
        };
      }
    }
  };

  const reportData = buildReportData();

  const triggerDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    pushToast(`Downloaded ${filename}`, 'success');
  };

  const handleExportReport = async (format: 'csv' | 'json') => {
    const filename = `habitforge_${reportType}_${todayKey}.${format}`;
    try {
      const resp = await fetch(
        `/api/reports/generate?type=${encodeURIComponent(reportType)}&format=${format}`
      );
      if (resp.ok) {
        const bodyText = await resp.text();
        triggerDownload(
          filename,
          bodyText,
          format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json'
        );
        return;
      }
    } catch {
      // Offline fallback below
    }
    triggerDownload(
      filename,
      format === 'csv' ? reportData.csv : JSON.stringify(reportData.json, null, 2),
      format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json'
    );
  };

  return (
    <div className="space-y-6">
      {/* Controls & Export Actions */}
      <section className="no-print bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-[#E9E1F5]/70 dark:bg-[#1C1821] rounded-lg overflow-x-auto">
          {(
            [
              ['weekly', 'Weekly Report'],
              ['monthly', 'Monthly Report'],
              ['habits', 'Habit Performance'],
              ['goals', 'Goal Achievement'],
            ] as const
          ).map(([id, label]) => (
