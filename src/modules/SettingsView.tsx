import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  HardDrive,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useHabitForge } from '../context/HabitForgeContext.tsx';
import type { DateFormatPreference, HabitForgeStore } from '../types/habitforge.ts';
import { validateStoreIntegrity } from '../engine/habitEngine.ts';

export const SettingsView: React.FC = () => {
  const {
    store,
    todayKey,
    updateSettings,
    importStore,
    resetToSampleData,
    clearAllUserData,
    backups,
    integrityAudit,
    runIntegrityAudit,
    createBackup,
    restoreBackup,
    pushToast,
  } = useHabitForge();

  const [newCategory, setNewCategory] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const integrity = validateStoreIntegrity(store);

  const handleRunIntegrityCheck = async () => {
    const res = await runIntegrityAudit();
    if (res?.valid) {
      pushToast(`Verified ${res.files.filter((f) => f.exists).length} local JSON files cleanly.`, 'success');
    } else if (res) {
      pushToast(`Integrity check found ${res.errors.length} issue(s).`, 'warning');
    } else {
      pushToast('Verified browser LocalStorage integrity offline.', 'neutral');
    }
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCategory.trim();
    if (!clean) return;
    if (store.settings.categories.includes(clean)) {
      pushToast('Category already exists.', 'warning');
      return;
    }
    updateSettings({ categories: [...store.settings.categories, clean] });
    setNewCategory('');
    pushToast(`Category "${clean}" added.`, 'success');
  };

  const handleRemoveCategory = (cat: string) => {
    if (store.settings.categories.length <= 1) {
      pushToast('Keep at least one habit category.', 'warning');
      return;
    }
    updateSettings({
      categories: store.settings.categories.filter((c) => c !== cat),
    });
  };

  const handleExportFullJson = () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `habitforge_full_backup_${todayKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Exported complete HabitForge JSON backup.', 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as HabitForgeStore;
      importStore(parsed);
    } catch {
      pushToast('Selected file is not valid HabitForge JSON.', 'warning');
    } finally {
      e.target.value = '';
    }
  };

  const widgetLabels: { key: keyof typeof store.settings.dashboardWidgets; label: string }[] = [
    { key: 'showTodayHabits', label: 'Today’s Scheduled Habits' },
    { key: 'showWeeklyProgress', label: '7-Day Completion Rhythm' },
    { key: 'showStreaks', label: 'Current Streaks Panel' },
    { key: 'showGoals', label: 'Active Goals Overview' },
    { key: 'showMonthlyStats', label: '30-Day Snapshot' },
    { key: 'showRecentActivity', label: 'Recent Activity Feed' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Personalization & Preferences */}
        <div className="lg:col-span-6 space-y-6">
          <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0] pb-3 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
              Appearance & Regional Preferences
            </h2>

            <div>
              <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                Display Name
              </label>
              <input
                type="text"
                value={store.settings.userName}
                onChange={(e) => updateSettings({ userName: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1.5">
                  Color Mode
                </label>
                <div className="flex items-center gap-1 p-1 bg-[#E9E1F5]/70 dark:bg-[#1C1821] rounded-lg">
                  {(['light', 'dark'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => updateSettings({ theme: mode })}
                      className={`flex-1 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                        store.settings.theme === mode
                          ? 'bg-white dark:bg-[#3A3045] text-[#302B34] dark:text-[#FFF9F0] shadow-xs'
                          : 'text-[#493B54]/75 dark:text-[#BCA9DC]/75'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1.5">
                  Week Starts On
                </label>
                <div className="flex items-center gap-1 p-1 bg-[#E9E1F5]/70 dark:bg-[#1C1821] rounded-lg">
                  {(
                    [
                      [1, 'Monday'],
                      [0, 'Sunday'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => updateSettings({ weekStart: val })}
                      className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                        store.settings.weekStart === val
                          ? 'bg-white dark:bg-[#3A3045] text-[#302B34] dark:text-[#FFF9F0] shadow-xs'
                          : 'text-[#493B54]/75 dark:text-[#BCA9DC]/75'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#493B54]/80 dark:text-[#BCA9DC]/85 mb-1">
                Date Format
              </label>
              <select
                value={store.settings.dateFormat}
                onChange={(e) =>
                  updateSettings({ dateFormat: e.target.value as DateFormatPreference })
                }
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
              >
                <option value="MMM d, yyyy">Dec 6, 2026 (MMM d, yyyy)</option>
                <option value="yyyy-MM-dd">2026-12-06 (ISO yyyy-MM-dd)</option>
                <option value="dd/MM/yyyy">06/12/2026 (dd/MM/yyyy)</option>
                <option value="MM/dd/yyyy">12/06/2026 (MM/dd/yyyy)</option>
              </select>
            </div>
          </section>

          <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0] pb-3 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
              Dashboard Customization
            </h2>
            <div className="space-y-2.5">
              {widgetLabels.map((w) => (
                <label
                  key={w.key}
                  className="flex items-center justify-between py-1.5 text-sm cursor-pointer"
                >
                  <span className="text-[#302B34] dark:text-[#E9E1F5]">{w.label}</span>
                  <input
                    type="checkbox"
                    checked={store.settings.dashboardWidgets[w.key]}
                    onChange={(e) =>
                      updateSettings({
                        dashboardWidgets: {
                          ...store.settings.dashboardWidgets,
                          [w.key]: e.target.checked,
                        },
                      })
                    }
                    className="h-4 w-4 rounded accent-[#493B54] dark:accent-[#BCA9DC]"
                  />
                </label>
              ))}
            </div>
          </section>

          <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0] pb-3 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
              Habit & Goal Categories
            </h2>
