import type { AppSettings } from '../../core/types';
import { db } from '../database/database';

export interface StorageHealthInfo {
  persisted: boolean | null;
  usageBytes: number | null;
  quotaBytes: number | null;
}

export const settingsRepository = {
  async updateAppSettings(patch: Partial<Omit<AppSettings, 'id' | 'updatedAt'>>): Promise<void> {
    const current = await db.appSettings.get('default');
    const nowIso = new Date().toISOString();
    await db.appSettings.put({
      id: 'default',
      theme: patch.theme ?? current?.theme ?? 'dark',
      countRestDaysInDiscipline:
        patch.countRestDaysInDiscipline ?? current?.countRestDaysInDiscipline ?? true,
      defaultRestTimerSeconds:
        patch.defaultRestTimerSeconds ?? current?.defaultRestTimerSeconds ?? 90,
      backupReminderIntervalDays:
        patch.backupReminderIntervalDays ?? current?.backupReminderIntervalDays ?? 7,
      lastBackupAt:
        patch.lastBackupAt !== undefined ? patch.lastBackupAt : current?.lastBackupAt ?? null,
      updatedAt: nowIso,
    });
  },

  async requestPersistentStorage(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
      return false;
    }
    try {
      return await navigator.storage.persist();
    } catch {
      return false;
    }
  },

  async getStorageHealthInfo(): Promise<StorageHealthInfo> {
    if (typeof navigator === 'undefined' || !navigator.storage) {
      return { persisted: null, usageBytes: null, quotaBytes: null };
    }
    let persisted: boolean | null = null;
    let usageBytes: number | null = null;
    let quotaBytes: number | null = null;
    try {
      if (navigator.storage.persisted) {
        persisted = await navigator.storage.persisted();
      }
      if (navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        usageBytes = est.usage ?? null;
        quotaBytes = est.quota ?? null;
      }
    } catch {
      // Browser denied storage inspection
    }
    return { persisted, usageBytes, quotaBytes };
  },
};
