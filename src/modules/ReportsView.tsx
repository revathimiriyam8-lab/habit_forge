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
            <button
              key={id}
              type="button"
              onClick={() => setReportType(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                reportType === id
                  ? 'bg-white dark:bg-[#3A3045] text-[#302B34] dark:text-[#FFF9F0] shadow-xs'
                  : 'text-[#493B54]/75 dark:text-[#BCA9DC]/75'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => handleExportReport('csv')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-[#493B54]/20 dark:border-[#BCA9DC]/25 text-[#493B54] dark:text-[#E9E1F5] hover:bg-[#E9E1F5]/50 dark:hover:bg-[#352C40] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => handleExportReport('json')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-[#493B54]/20 dark:border-[#BCA9DC]/25 text-[#493B54] dark:text-[#E9E1F5] hover:bg-[#E9E1F5]/50 dark:hover:bg-[#352C40] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => saveReportSnapshot(reportType, 'json', reportData.json)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#E9E1F5] text-[#493B54] dark:bg-[#3A3045] dark:text-[#FFF9F0] whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            Save Local Snapshot
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821] whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Summary
          </button>
        </div>
      </section>

      {/* Printable Report Sheet */}
      <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-5 border-b border-[#493B54]/12 dark:border-[#BCA9DC]/14">
          <div>
            <div className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">
              HabitForge Personal Report · {store.settings.userName || 'Workspace'}
            </div>
            <h2 className="font-display text-xl font-bold text-[#302B34] dark:text-[#FFF9F0] mt-1">
              {reportData.title}
            </h2>
          </div>
          <div className="text-xs font-mono tabular-nums text-[#493B54]/70 dark:text-[#BCA9DC]/75">
            Generated {formatDisplayDate(todayKey, store.settings.dateFormat)}
          </div>
        </div>

        {(reportType === 'weekly' || reportType === 'monthly') && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#493B54]/12 dark:border-[#BCA9DC]/15 text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">
                  <th className="py-2.5 pr-4 font-medium">Date</th>
                  <th className="py-2.5 px-3 font-medium text-right">Completed</th>
                  <th className="py-2.5 px-3 font-medium text-right">Scheduled</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Completion %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#493B54]/8 dark:divide-[#BCA9DC]/10">
                {(reportType === 'weekly' ? weeklyRows : analytics30.dailySeries).map((row) => (
                  <tr key={row.date}>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-[#302B34] dark:text-[#FFF9F0]">
                      {formatDisplayDate(row.date, store.settings.dateFormat)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{row.completed}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{row.scheduled}</td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-semibold">
                      {row.percentage}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {reportType === 'habits' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#493B54]/12 dark:border-[#BCA9DC]/15 text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">
                  <th className="py-2.5 pr-4 font-medium">Habit</th>
                  <th className="py-2.5 px-3 font-medium">Category</th>
                  <th className="py-2.5 px-3 font-medium text-right">Current</th>
                  <th className="py-2.5 px-3 font-medium text-right">Longest</th>
                  <th className="py-2.5 px-3 font-medium text-right">Total</th>
                  <th className="py-2.5 pl-3 font-medium text-right">30d %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#493B54]/8 dark:divide-[#BCA9DC]/10">
                {analytics30.habitComparisons.map(({ habit, stats }) => (
                  <tr key={habit.id}>
                    <td className="py-2.5 pr-4 font-medium text-[#302B34] dark:text-[#FFF9F0]">
                      {habit.name}
                    </td>
                    <td className="py-2.5 px-3 text-[#493B54]/75 dark:text-[#BCA9DC]/75">
                      {habit.category}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {stats.currentStreak}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {stats.longestStreak}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {stats.totalCompletions}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-semibold">
                      {stats.monthlyConsistency}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {reportType === 'goals' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#493B54]/12 dark:border-[#BCA9DC]/15 text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75">
                  <th className="py-2.5 pr-4 font-medium">Goal</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium">Deadline</th>
                  <th className="py-2.5 px-3 font-medium text-right">Milestones</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#493B54]/8 dark:divide-[#BCA9DC]/10">
                {goalRows.map(({ goal, progress }) => (
                  <tr key={goal.id}>
                    <td className="py-2.5 pr-4 font-medium text-[#302B34] dark:text-[#FFF9F0]">
                      {goal.title}
                    </td>
                    <td className="py-2.5 px-3 capitalize text-[#493B54]/75 dark:text-[#BCA9DC]/75">
                      {goal.status}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {formatDisplayDate(goal.deadline, store.settings.dateFormat)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {progress.completedMilestones}/{progress.totalMilestones}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-semibold">
                      {progress.percentage}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Saved Snapshots in HabitForgeData/reports/ */}
      <section className="no-print bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6">
        <h3 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0] pb-3 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
          Saved Local Report Snapshots (HabitForgeData/reports/)
        </h3>
        {savedReports.length === 0 ? (
          <p className="py-5 text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">
            Click “Save Local Snapshot” above to archive a timestamped report JSON into your local directory.
          </p>
        ) : (
          <ul className="divide-y divide-[#493B54]/10 dark:divide-[#BCA9DC]/12 mt-1">
            {savedReports.map((rep) => (
              <li key={rep.filename} className="py-3 flex items-center justify-between gap-3 text-sm">
                <div>
                  <div className="font-mono text-xs text-[#302B34] dark:text-[#FFF9F0]">
                    {rep.filename}
                  </div>
                  <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70 capitalize">
                    {rep.type} · {rep.format.toUpperCase()} · {(rep.sizeBytes / 1024).toFixed(1)} KB
                  </div>
                </div>
                <span className="text-xs font-mono tabular-nums text-[#493B54]/65 dark:text-[#BCA9DC]/70">
                  {rep.createdAt.slice(0, 10)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
