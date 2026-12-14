import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Download,
  HardDrive,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { backupRepository, type RestoreSummary } from '../../data/repository/backupRepository';
import {
  settingsRepository,
  type StorageHealthInfo,
} from '../../data/repository/settingsRepository';
import { parseAndValidateBackupJson, type BackupPreview } from '../../data/backup/backupLogic';
import type { AppSettings, BackupPayload, DatabaseMetadata, ThemeMode } from '../../core/types';
import {
  Button,
  ConfirmDialog,
  FieldLabel,
  Input,
  Panel,
  Select,
} from '../../components/ui/Primitives';

interface SettingsViewProps {
  settings: AppSettings | null;
  metadata: DatabaseMetadata | null;
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
  onDataReset: () => void;
}

function formatBytes(bytes: number | null): string {
  if (bytes === null) return 'Tidak tersedia';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  metadata,
  themeMode,
  onChangeThemeMode,
  onDataReset,
}) => {
  const [storageInfo, setStorageInfo] = useState<StorageHealthInfo>({
    persisted: null,
    usageBytes: null,
    quotaBytes: null,
    usageScope: null,
  });
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const [lastRestoreSummary, setLastRestoreSummary] = useState<RestoreSummary | null>(null);

  const [pendingBackup, setPendingBackup] = useState<{
    payload: BackupPayload;
    preview: BackupPreview;
    fileName: string;
  } | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('replace');
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);
  const [clearAllConfirmOpen, setClearAllConfirmOpen] = useState(false);
  const [clearAllBusy, setClearAllBusy] = useState(false);

  const refreshStorageInfo = async () => {
    const info = await settingsRepository.getStorageHealthInfo();
    setStorageInfo(info);
  };

  useEffect(() => {
    refreshStorageInfo();
  }, []);

  const handleRequestPersist = async () => {
    const granted = await settingsRepository.requestPersistentStorage();
    await refreshStorageInfo();
    setFeedback({
      type: granted ? 'success' : 'error',
      message: granted
        ? 'Penyimpanan persisten diaktifkan untuk situs ini.'
        : 'Browser belum mengaktifkan penyimpanan persisten otomatis; ekspor cadangan JSON secara berkala.',
    });
  };

  const handleExportJson = async () => {
    try {
      const payload = await backupRepository.exportFullBackup();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dashboard-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setFeedback({
        type: 'success',
        message: 'Cadangan JSON lengkap berhasil diekspor.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal mengekspor cadangan.',
      });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const { payload, preview } = parseAndValidateBackupJson(text);
      setPendingBackup({ payload, preview, fileName: file.name });
      setFeedback(null);
      setLastRestoreSummary(null);
    } catch (err) {
      setPendingBackup(null);
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'File cadangan tidak valid.',
      });
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingBackup) return;
    try {
      const summary = await backupRepository.restoreFromBackup(
        pendingBackup.payload,
        restoreMode
      );
      setRestoreConfirmOpen(false);
      setPendingBackup(null);
      setLastRestoreSummary(summary);
      await refreshStorageInfo();
      setFeedback({
        type: 'success',
        message:
          summary.mode === 'replace'
            ? `Import selesai: ${summary.counts.splits} split, ${summary.counts.exercises} gerakan, ${summary.counts.workoutSessions} sesi, ${summary.counts.workoutSets} set, dan ${summary.counts.bodyMetrics} pengukuran tubuh berhasil dipulihkan.`
            : `Penggabungan selesai (${summary.addedTotal} baru ditambahkan, ${summary.updatedTotal} diperbarui).`,
      });
    } catch (err) {
      setRestoreConfirmOpen(false);
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? `Import dibatalkan dan data lama dipertahankan: ${err.message}`
            : 'Gagal memulihkan data; seluruh perubahan telah dibatalkan.',
      });
    }
  };

  const handleClearAllData = async () => {
    if (clearAllBusy) return;
    setClearAllBusy(true);
    try {
      await backupRepository.clearAllApplicationData();
      setClearAllConfirmOpen(false);
      setLastRestoreSummary(null);
      onDataReset();
      await refreshStorageInfo();
      setFeedback({
        type: 'success',
        message: 'Semua data lokal telah dihapus dan database dibuat ulang dengan data awal.',
      });
    } catch (error) {
      setClearAllConfirmOpen(false);
      setFeedback({
        type: 'error',
        message:
          error instanceof Error
            ? `Reset data gagal: ${error.message}`
            : 'Reset data gagal. Data lama mungkin masih tersimpan.',
      });
    } finally {
      setClearAllBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <AnimatePresence>
        {feedback && (
          <motion.div
            key="settings-feedback"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
          >
            <Panel
              className={`px-4 py-3 text-xs font-medium ${
                feedback.type === 'success'
                  ? 'border-emerald-500/40 bg-emerald-500/8 text-emerald-700 dark:text-emerald-400'
                  : 'border-rose-500/40 bg-rose-500/8 text-rose-700 dark:text-rose-400'
              }`}
            >
              {feedback.message}
            </Panel>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {lastRestoreSummary && (
          <motion.div
            key="restore-summary"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <Panel className="p-4 text-xs space-y-2">
              <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                Ringkasan Import Data
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                <div>Split: {lastRestoreSummary.counts.splits}</div>
                <div>Gerakan: {lastRestoreSummary.counts.exercises}</div>
                <div>Aturan Mingguan: {lastRestoreSummary.counts.weeklyRules}</div>
                <div>Jadwal Khusus: {lastRestoreSummary.counts.dateOverrides}</div>
                <div>Log Harian: {lastRestoreSummary.counts.dailyLogs}</div>
                <div>Sesi Latihan: {lastRestoreSummary.counts.workoutSessions}</div>
                <div>Gerakan Sesi: {lastRestoreSummary.counts.workoutSessionExercises}</div>
                <div>Set Latihan: {lastRestoreSummary.counts.workoutSets}</div>
                <div>Profil: {lastRestoreSummary.counts.userProfileGoal}</div>
                <div>Pengukuran: {lastRestoreSummary.counts.bodyMetrics}</div>
                <div>Pengaturan: {lastRestoreSummary.counts.appSettings}</div>
              </div>
            </Panel>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Backup Export & Import */}
      <Panel className="p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800/80 pb-4">
          <div>
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Backup & Restore JSON
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Ekspor dan pulihkan seluruh data Dashboard dengan menjaga ID, relasi, histori, catatan, dan rating.
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            className="w-full sm:w-auto shrink-0"
            onClick={handleExportJson}
          >
            <Download className="w-4 h-4" />
            Ekspor Backup JSON
          </Button>
        </div>

        <div className="space-y-4">
          <div>
            <FieldLabel htmlFor="backup-file-input">Impor dari File Cadangan (.json)</FieldLabel>
            <label
              htmlFor="backup-file-input"
              className="mt-1 flex items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-[#0D1014] px-4 py-5 sm:py-6 text-center text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:border-emerald-500 hover:bg-emerald-500/[0.03] active:scale-[0.995] transition-all duration-150 cursor-pointer"
            >
              <Upload className="w-4 h-4 shrink-0 text-emerald-500" />
              <span>Pilih file backup JSON Dashboard untuk divalidasi & dipratinjau</span>
              <input
                id="backup-file-input"
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={handleFileChange}
              />
            </label>
          </div>

          {pendingBackup && (
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-4 bg-zinc-50 dark:bg-[#0D1014]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Pratinjau: {pendingBackup.fileName}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">
                    Diekspor: {new Date(pendingBackup.preview.exportedAt).toLocaleString('id-ID')} ·
                    backupVersion {pendingBackup.preview.backupVersion} · schemaVersion{' '}
                    {pendingBackup.preview.schemaVersion}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setPendingBackup(null)}>
                  Batalkan File
                </Button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
                <div>Split: {pendingBackup.preview.counts.splits}</div>
                <div>Gerakan: {pendingBackup.preview.counts.exercises}</div>
                <div>Sesi: {pendingBackup.preview.counts.workoutSessions}</div>
                <div>Gerakan Sesi: {pendingBackup.preview.counts.workoutSessionExercises}</div>
                <div>Set: {pendingBackup.preview.counts.workoutSets}</div>
                <div>Log Harian: {pendingBackup.preview.counts.dailyLogs}</div>
                <div>Override: {pendingBackup.preview.counts.dateOverrides}</div>
                <div>Pengukuran: {pendingBackup.preview.counts.bodyMetrics}</div>
                <div>Aturan Mingguan: {pendingBackup.preview.counts.weeklyRules}</div>
                <div>Profil: {pendingBackup.preview.counts.userProfileGoal}</div>
                <div>Pengaturan: {pendingBackup.preview.counts.appSettings}</div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <div>
                  <FieldLabel htmlFor="restore-mode">Mode Pemulihan</FieldLabel>
                  <Select
                    id="restore-mode"
                    value={restoreMode}
                    onChange={(e) => setRestoreMode(e.target.value as 'merge' | 'replace')}
                  >
                    <option value="replace">Ganti Semua Data Saat Ini (Penuh)</option>
                    <option value="merge">Gabungkan & Perbarui Berdasarkan ID</option>
                  </Select>
                </div>
                <div className="flex items-end justify-end">
                  <Button
                    variant="primary"
                    className="w-full sm:w-auto bg-blue-600 hover:bg-blue-500 active:bg-blue-700 dark:bg-blue-500 dark:text-white dark:hover:bg-blue-400 dark:active:bg-blue-500 hover:shadow-blue-500/15 focus-visible:ring-blue-500"
                    onClick={() => setRestoreConfirmOpen(true)}
                  >
                    Jalankan Pemulihan
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </Panel>

      {/* Preferences & Local Storage Info */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
        <Panel className="p-4 sm:p-6 space-y-5">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Preferensi Aplikasi
          </h2>

          <div className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Tema Tampilan</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Ikuti perangkat atau pilih tema secara manual.
                </p>
              </div>
              <Select
                aria-label="Tema tampilan"
                value={themeMode}
                onChange={(event) => onChangeThemeMode(event.target.value as ThemeMode)}
                className="w-full sm:w-40"
              >
                <option value="system">Otomatis</option>
                <option value="light">Terang</option>
                <option value="dark">Gelap</option>
              </Select>
            </div>

            <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800/80">
              <FieldLabel htmlFor="set-rest">Timer Istirahat Default (detik)</FieldLabel>
              <Input
                id="set-rest"
                type="number"
                min={15}
                max={600}
                value={settings?.defaultRestTimerSeconds ?? 90}
                onChange={(e) => {
                  const val = Math.max(15, Math.min(600, Number(e.target.value) || 90));
                  settingsRepository.updateAppSettings({ defaultRestTimerSeconds: val });
                }}
              />
            </div>
          </div>
        </Panel>

        <Panel className="p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Penyimpanan Lokal
            </h2>
            <HardDrive className="w-4 h-4 text-zinc-400" />
          </div>

          <div className="grid grid-cols-2 gap-4 py-2 text-xs">
            <div>
              <p className="text-zinc-500 dark:text-zinc-400">Status Persisten</p>
              <p className="mt-1 font-semibold text-zinc-900 dark:text-zinc-100">
                {storageInfo.persisted === true
                  ? 'Aktif (Persisten)'
                  : storageInfo.persisted === false
                    ? 'Standar (Best-Effort)'
                    : 'Tidak Diketahui'}
              </p>
            </div>
            <div>
              <p className="text-zinc-500 dark:text-zinc-400">
                {storageInfo.usageScope === 'indexedDB'
                  ? 'Penggunaan IndexedDB'
                  : storageInfo.usageScope === 'site'
                    ? 'Penggunaan Situs'
                    : 'Penggunaan Penyimpanan'}
              </p>
              <p className="mt-1 font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
                {formatBytes(storageInfo.usageBytes)} / {formatBytes(storageInfo.quotaBytes)}
              </p>
            </div>
            <div>
              <p className="text-zinc-500 dark:text-zinc-400">Versi DB Lokal</p>
              <p className="mt-1 font-mono tabular-nums font-semibold">
                v{metadata?.schemaVersion ?? 4}
              </p>
            </div>
            <div>
              <p className="text-zinc-500 dark:text-zinc-400">Cadangan Terakhir</p>
              <p className="mt-1 font-mono tabular-nums font-semibold">
                {settings?.lastBackupAt
                  ? new Date(settings.lastBackupAt).toLocaleDateString('id-ID')
                  : 'Belum pernah'}
              </p>
            </div>
            {storageInfo.usageScope && (
              <p className="col-span-2 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {storageInfo.usageScope === 'site'
                    ? 'Estimasi mencakup cache offline situs.'
                    : 'Browser dapat mempertahankan ruang database yang pernah dipakai.'}{' '}
                  Angka bisa berubah atau terlambat turun setelah reset.
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5 sm:gap-2">
            <Button
              variant="outline"
              size="sm"
              className="w-full sm:w-auto"
              onClick={handleRequestPersist}
            >
              <ShieldCheck className="w-4 h-4" />
              Minta Penyimpanan Persisten
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="w-full sm:w-auto"
              onClick={refreshStorageInfo}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Segarkan Status
            </Button>
          </div>
        </Panel>
      </div>

      {/* Reset Local Data */}
      <Panel className="p-4 sm:p-6 border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" />
            Reset Data Lokal
          </h3>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Menghapus seluruh data latihan di browser dan mengembalikan struktur awal.
          </p>
        </div>
        <Button
          variant="danger"
          size="sm"
          className="w-full sm:w-auto shrink-0"
          onClick={() => setClearAllConfirmOpen(true)}
        >
          <Trash2 className="w-4 h-4" />
          Reset Semua Data
        </Button>
      </Panel>

      <ConfirmDialog
        open={restoreConfirmOpen}
        onClose={() => setRestoreConfirmOpen(false)}
        onConfirm={handleConfirmRestore}
        variant={restoreMode === 'replace' ? 'danger' : 'primary'}
        title={
          restoreMode === 'replace'
            ? 'Timpa Seluruh Data Saat Ini?'
            : 'Gabungkan Data Cadangan?'
        }
        message={
          restoreMode === 'replace'
            ? 'Mode "Ganti Semua" akan menghapus seluruh data saat ini dan menggantinya dengan data dari file cadangan dengan mempertahankan seluruh ID dan riwayat asli.'
            : 'Data baru dari file cadangan akan ditambahkan, dan entri dengan ID yang sama akan diperbarui tanpa mengubah ID.'
        }
        confirmLabel="Ya, Pulihkan Data"
      />

      <ConfirmDialog
        open={clearAllConfirmOpen}
        onClose={() => setClearAllConfirmOpen(false)}
        onConfirm={handleClearAllData}
        busy={clearAllBusy}
        title="Hapus Seluruh Data Aplikasi?"
        message="Tindakan ini tidak dapat dibatalkan kecuali Anda telah mengekspor cadangan JSON. Yakin ingin melanjutkan?"
        confirmLabel="Hapus Permanen"
      />
    </div>
  );
};
