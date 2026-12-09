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
            <form onSubmit={handleAddCategory} className="flex gap-2">
              <input
                type="text"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Add custom category (e.g., Creative Writing)"
                className="flex-1 px-3 py-2 text-sm rounded-lg border border-[#493B54]/20 dark:border-[#BCA9DC]/25 bg-[#FFF9F0] dark:bg-[#1C1821]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-4 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821] whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>
            <ul className="divide-y divide-[#493B54]/8 dark:divide-[#BCA9DC]/10">
              {store.settings.categories.map((cat) => (
                <li key={cat} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="text-[#302B34] dark:text-[#FFF9F0]">{cat}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveCategory(cat)}
                    className="text-xs text-[#8F3A4B] dark:text-[#F3B0BE] hover:underline"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Right: Local JSON Storage, Backups, Import/Export & Integrity */}
        <div className="lg:col-span-6 space-y-6">
          <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
              <h2 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
                Local JSON Storage & Data Integrity
              </h2>
              <ShieldCheck className="h-4 w-4 text-[#493B54] dark:text-[#BCA9DC]" />
            </div>

            <p className="text-xs text-[#493B54]/75 dark:text-[#BCA9DC]/80 leading-relaxed">
              Zero database architecture. All records are persisted locally across{' '}
              <span className="font-mono">HabitForgeData/</span> JSON files and mirrored to Browser LocalStorage for offline continuity.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div className="p-3 rounded-lg bg-[#FFF9F0] dark:bg-[#1C1821]">
                <div className="font-mono text-lg font-semibold tabular-nums">{integrity.summary.habits}</div>
                <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70">Habits</div>
              </div>
              <div className="p-3 rounded-lg bg-[#FFF9F0] dark:bg-[#1C1821]">
                <div className="font-mono text-lg font-semibold tabular-nums">{integrity.summary.logs}</div>
                <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70">Check-ins</div>
              </div>
              <div className="p-3 rounded-lg bg-[#FFF9F0] dark:bg-[#1C1821]">
                <div className="font-mono text-lg font-semibold tabular-nums">{integrity.summary.goals}</div>
                <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70">Goals</div>
              </div>
              <div className="p-3 rounded-lg bg-[#FFF9F0] dark:bg-[#1C1821]">
                <div className="font-mono text-lg font-semibold tabular-nums">{integrity.summary.journal}</div>
                <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70">Journal</div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-[#493B54] dark:text-[#BCA9DC]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {integrity.valid
                    ? 'Integrity check passed: all record IDs, dates, and JSON structures are valid.'
                    : `Found ${integrity.errors.length} integrity warning(s).`}
                </span>
              </div>
              <button
                type="button"
                onClick={handleRunIntegrityCheck}
                className="text-xs font-medium underline hover:opacity-80 whitespace-nowrap shrink-0"
              >
                Verify Local Files
              </button>
            </div>

            {integrityAudit?.files && integrityAudit.files.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 text-[11px] font-mono text-[#493B54]/70 dark:text-[#BCA9DC]/75">
                {integrityAudit.files.map((f) => (
                  <div
                    key={f.file}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-[#FFF9F0] dark:bg-[#1C1821]"
                  >
                    <span className="truncate">{f.file}</span>
                    <span className="tabular-nums ml-2 shrink-0">
                      {f.exists ? `${(f.sizeBytes / 1024).toFixed(1)} KB` : 'Pending'}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2.5 flex-wrap pt-2">
              <button
                type="button"
                onClick={handleExportFullJson}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821]"
              >
                <Download className="h-3.5 w-3.5" />
                Export All JSON
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-[#493B54]/20 dark:border-[#BCA9DC]/25 text-[#493B54] dark:text-[#E9E1F5]"
              >
                <Upload className="h-3.5 w-3.5" />
                Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
          </section>

          <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
              <div>
                <h2 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0]">
                  Local Snapshots & Restore
                </h2>
                <p className="text-xs text-[#493B54]/70 dark:text-[#BCA9DC]/75 mt-0.5">
                  Saved directly to HabitForgeData/backups/
                </p>
              </div>
              <button
                type="button"
                onClick={() => createBackup()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#E9E1F5] text-[#493B54] dark:bg-[#3A3045] dark:text-[#FFF9F0] whitespace-nowrap"
              >
                <HardDrive className="h-3.5 w-3.5" />
                Create Backup
              </button>
            </div>

            {backups.length === 0 ? (
              <p className="py-4 text-sm text-[#302B34]/65 dark:text-[#E9E1F5]/65">
                No backup files yet. Click “Create Backup” to save a point-in-time local JSON snapshot.
              </p>
            ) : (
              <ul className="divide-y divide-[#493B54]/10 dark:divide-[#BCA9DC]/12 max-h-60 overflow-y-auto">
                {backups.map((bk) => (
                  <li key={bk.filename} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-mono text-xs text-[#302B34] dark:text-[#FFF9F0] truncate">
                        {bk.filename}
                      </div>
                      <div className="text-xs text-[#493B54]/65 dark:text-[#BCA9DC]/70 font-mono tabular-nums">
                        {bk.habitCount} habits · {bk.goalCount} goals · {(bk.sizeBytes / 1024).toFixed(1)} KB
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => restoreBackup(bk.filename)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[#493B54]/20 dark:border-[#BCA9DC]/25 text-[#493B54] dark:text-[#E9E1F5] hover:bg-[#E9E1F5]/60 dark:hover:bg-[#352C40] shrink-0"
                    >
                      Restore
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white dark:bg-[#25202C] border border-[#493B54]/12 dark:border-[#BCA9DC]/15 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#302B34] dark:text-[#FFF9F0] pb-3 border-b border-[#493B54]/10 dark:border-[#BCA9DC]/12">
              Workspace Data Controls
            </h2>
            <div className="flex items-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={resetToSampleData}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-[#493B54]/20 dark:border-[#BCA9DC]/25 text-[#493B54] dark:text-[#E9E1F5]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Load Sample Data
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-[#8F3A4B] dark:text-[#F3B0BE] border border-[#C985A2]/40 hover:bg-[#F3DCE8]/50 dark:hover:bg-[#492A37]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear All Records
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      clearAllUserData();
                      setConfirmClear(false);
                    }}
                    className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#8F3A4B] text-white"
                  >
                    Confirm Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-3 py-2 rounded-lg text-xs font-medium border border-[#493B54]/20"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
