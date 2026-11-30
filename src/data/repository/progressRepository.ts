import { createId } from '../../core/utils';
import type { BodyMetricEntry, UserProfileGoal } from '../../core/types';
import { db } from '../database/database';

export const progressRepository = {
  async saveProfileGoal(
    input: Omit<UserProfileGoal, 'id' | 'updatedAt'>
  ): Promise<void> {
    await db.userProfileGoal.put({
      ...input,
      id: 'default',
      updatedAt: new Date().toISOString(),
    });
  },

  async addBodyMetricEntry(
    input: Omit<BodyMetricEntry, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<BodyMetricEntry> {
    const now = new Date().toISOString();
    const entry: BodyMetricEntry = {
      ...input,
      id: createId('metric'),
      createdAt: now,
      updatedAt: now,
    };

    await db.transaction('rw', [db.bodyMetricEntries, db.userProfileGoal], async () => {
      await db.bodyMetricEntries.put(entry);
      await syncLatestMetricsToProfile();
    });

    return entry;
  },

  async updateBodyMetricEntry(
    id: string,
    patch: Partial<Omit<BodyMetricEntry, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<void> {
    await db.transaction('rw', [db.bodyMetricEntries, db.userProfileGoal], async () => {
      await db.bodyMetricEntries.update(id, {
        ...patch,
        updatedAt: new Date().toISOString(),
      });
      await syncLatestMetricsToProfile();
    });
  },

  async deleteBodyMetricEntry(id: string): Promise<void> {
    await db.transaction('rw', [db.bodyMetricEntries, db.userProfileGoal], async () => {
      await db.bodyMetricEntries.delete(id);
      await syncLatestMetricsToProfile();
    });
  },
};

async function syncLatestMetricsToProfile(): Promise<void> {
  const all = await db.bodyMetricEntries.toArray();
  if (all.length === 0) return;
  const sorted = all.sort((a, b) => {
    if (a.dateKey !== b.dateKey) return b.dateKey.localeCompare(a.dateKey);
    return b.createdAt.localeCompare(a.createdAt);
  });
  const latest = sorted[0];
  const profile = await db.userProfileGoal.get('default');
  if (!profile) return;

  await db.userProfileGoal.update('default', {
    currentWeightKg: latest.weightKg,
    currentHeightCm: latest.heightCm ?? profile.currentHeightCm,
    updatedAt: new Date().toISOString(),
  });
}
