import { buildBackupPayload, mergeRecordsByKey } from '../backup/backupLogic';
import { todayDateKey } from '../../core/dateKey';
import type { BackupPayload } from '../../core/types';
import { db, ensureDatabaseInitialized } from '../database/database';
import {
  buildDatabaseMetadata,
  buildDefaultProfileGoal,
  buildDefaultSettings,
} from '../database/migrations';
import { settingsRepository } from './settingsRepository';

export interface RestoreSummary {
  mode: 'replace' | 'merge';
  addedTotal: number;
  updatedTotal: number;
  counts: {
    splits: number;
    exercises: number;
    weeklyRules: number;
    dateOverrides: number;
    dailyLogs: number;
    workoutSessions: number;
    workoutSessionExercises: number;
    workoutSets: number;
    userProfileGoal: number;
    bodyMetrics: number;
    appSettings: number;
  };
}

export const backupRepository = {
  async exportFullBackup(): Promise<BackupPayload> {
    const [
      workoutSplits,
      exerciseItems,
      weeklyDayRules,
      dateScheduleOverrides,
      dailyExerciseLogs,
      workoutSessions,
      workoutSessionExercises,
      workoutSets,
      userProfileGoal,
      bodyMetricEntries,
      appSettings,
    ] = await Promise.all([
      db.workoutSplits.toArray(),
      db.exerciseItems.toArray(),
      db.weeklyDayRules.toArray(),
      db.dateScheduleOverrides.toArray(),
      db.dailyExerciseLogs.toArray(),
      db.workoutSessions.toArray(),
      db.workoutSessionExercises.toArray(),
      db.workoutSets.toArray(),
      db.userProfileGoal.toArray(),
      db.bodyMetricEntries.toArray(),
      db.appSettings.toArray(),
    ]);

    const payload = buildBackupPayload({
      workoutSplits,
      exerciseItems,
      weeklyDayRules,
      dateScheduleOverrides,
      dailyExerciseLogs,
      workoutSessions,
      workoutSessionExercises,
      workoutSets,
      userProfileGoal,
      bodyMetricEntries,
      appSettings,
    });

    await settingsRepository.updateAppSettings({ lastBackupAt: payload.exportedAt });
    return payload;
  },

  async restoreFromBackup(
    payload: BackupPayload,
    mode: 'replace' | 'merge'
  ): Promise<RestoreSummary> {
    let addedTotal = 0;
    let updatedTotal = 0;
    const nowIso = new Date().toISOString();
    const todayKey = todayDateKey();

    await db.transaction(
      'rw',
      [
        db.workoutSplits,
        db.exerciseItems,
        db.weeklyDayRules,
        db.dateScheduleOverrides,
        db.dailyExerciseLogs,
        db.workoutSessions,
        db.workoutSessionExercises,
        db.workoutSets,
        db.userProfileGoal,
        db.bodyMetricEntries,
        db.appSettings,
        db.databaseMetadata,
      ],
      async () => {
        if (mode === 'replace') {
          await Promise.all([
            db.workoutSplits.clear(),
            db.exerciseItems.clear(),
            db.weeklyDayRules.clear(),
            db.dateScheduleOverrides.clear(),
            db.dailyExerciseLogs.clear(),
            db.workoutSessions.clear(),
            db.workoutSessionExercises.clear(),
            db.workoutSets.clear(),
            db.userProfileGoal.clear(),
            db.bodyMetricEntries.clear(),
            db.appSettings.clear(),
          ]);

          const profileToPut =
            payload.data.userProfileGoal.length > 0
              ? payload.data.userProfileGoal
              : [buildDefaultProfileGoal(todayKey, nowIso)];
          const settingsToPut =
            payload.data.appSettings.length > 0
              ? payload.data.appSettings
              : [buildDefaultSettings(nowIso)];

          await Promise.all([
            db.workoutSplits.bulkPut(payload.data.workoutSplits),
            db.exerciseItems.bulkPut(payload.data.exerciseItems),
            db.weeklyDayRules.bulkPut(payload.data.weeklyDayRules),
            db.dateScheduleOverrides.bulkPut(payload.data.dateScheduleOverrides),
            db.dailyExerciseLogs.bulkPut(payload.data.dailyExerciseLogs),
            db.workoutSessions.bulkPut(payload.data.workoutSessions),
            db.workoutSessionExercises.bulkPut(payload.data.workoutSessionExercises),
            db.workoutSets.bulkPut(payload.data.workoutSets),
            db.userProfileGoal.bulkPut(profileToPut),
            db.bodyMetricEntries.bulkPut(payload.data.bodyMetricEntries),
            db.appSettings.bulkPut(settingsToPut),
          ]);

          addedTotal =
            payload.data.workoutSplits.length +
            payload.data.exerciseItems.length +
            payload.data.weeklyDayRules.length +
            payload.data.dateScheduleOverrides.length +
            payload.data.dailyExerciseLogs.length +
            payload.data.workoutSessions.length +
            payload.data.workoutSessionExercises.length +
            payload.data.workoutSets.length +
            payload.data.userProfileGoal.length +
            payload.data.bodyMetricEntries.length +
            payload.data.appSettings.length;
        } else {
          const [
            splits,
            exercises,
            rules,
            overrides,
            logs,
            sessions,
            sessionExs,
            sets,
            profiles,
            metrics,
            settings,
          ] = await Promise.all([
            db.workoutSplits.toArray(),
            db.exerciseItems.toArray(),
            db.weeklyDayRules.toArray(),
            db.dateScheduleOverrides.toArray(),
            db.dailyExerciseLogs.toArray(),
            db.workoutSessions.toArray(),
            db.workoutSessionExercises.toArray(),
            db.workoutSets.toArray(),
            db.userProfileGoal.toArray(),
            db.bodyMetricEntries.toArray(),
            db.appSettings.toArray(),
          ]);

          const mSplits = mergeRecordsByKey(splits, payload.data.workoutSplits, (x) => x.id);
          const mEx = mergeRecordsByKey(exercises, payload.data.exerciseItems, (x) => x.id);
          const mRules = mergeRecordsByKey(rules, payload.data.weeklyDayRules, (x) => x.dayOfWeek);
          const mOverrides = mergeRecordsByKey(
            overrides,
            payload.data.dateScheduleOverrides,
            (x) => x.dateKey
          );
          const mLogs = mergeRecordsByKey(
            logs,
            payload.data.dailyExerciseLogs,
            (x) => `${x.dateKey}:${x.exerciseId}`
          );
          const mSessions = mergeRecordsByKey(sessions, payload.data.workoutSessions, (x) => x.id);
          const mSessEx = mergeRecordsByKey(
            sessionExs,
            payload.data.workoutSessionExercises,
            (x) => x.id
          );
          const mSets = mergeRecordsByKey(sets, payload.data.workoutSets, (x) => x.id);
          const mProfiles = mergeRecordsByKey(profiles, payload.data.userProfileGoal, (x) => x.id);
          const mMetrics = mergeRecordsByKey(metrics, payload.data.bodyMetricEntries, (x) => x.id);
          const mSettings = mergeRecordsByKey(settings, payload.data.appSettings, (x) => x.id);

          await Promise.all([
            db.workoutSplits.bulkPut(mSplits.merged),
            db.exerciseItems.bulkPut(mEx.merged),
            db.weeklyDayRules.bulkPut(mRules.merged),
            db.dateScheduleOverrides.bulkPut(mOverrides.merged),
            db.dailyExerciseLogs.bulkPut(mLogs.merged),
            db.workoutSessions.bulkPut(mSessions.merged),
            db.workoutSessionExercises.bulkPut(mSessEx.merged),
            db.workoutSets.bulkPut(mSets.merged),
            db.userProfileGoal.bulkPut(mProfiles.merged),
            db.bodyMetricEntries.bulkPut(mMetrics.merged),
            db.appSettings.bulkPut(mSettings.merged),
          ]);

          addedTotal =
            mSplits.added +
            mEx.added +
            mRules.added +
            mOverrides.added +
            mLogs.added +
            mSessions.added +
            mSessEx.added +
            mSets.added +
            mProfiles.added +
            mMetrics.added +
            mSettings.added;
          updatedTotal =
            mSplits.updated +
            mEx.updated +
            mRules.updated +
            mOverrides.updated +
            mLogs.updated +
            mSessions.updated +
            mSessEx.updated +
            mSets.updated +
            mProfiles.updated +
            mMetrics.updated +
            mSettings.updated;
        }

        await db.databaseMetadata.put(buildDatabaseMetadata(nowIso));
      }
    );

    return {
      mode,
      addedTotal,
      updatedTotal,
      counts: {
        splits: payload.data.workoutSplits.length,
        exercises: payload.data.exerciseItems.length,
        weeklyRules: payload.data.weeklyDayRules.length,
        dateOverrides: payload.data.dateScheduleOverrides.length,
        dailyLogs: payload.data.dailyExerciseLogs.length,
        workoutSessions: payload.data.workoutSessions.length,
        workoutSessionExercises: payload.data.workoutSessionExercises.length,
        workoutSets: payload.data.workoutSets.length,
        userProfileGoal: payload.data.userProfileGoal.length,
        bodyMetrics: payload.data.bodyMetricEntries.length,
        appSettings: payload.data.appSettings.length,
      },
    };
  },

  async clearAllApplicationData(): Promise<void> {
    await db.transaction(
      'rw',
      [
        db.workoutSplits,
        db.exerciseItems,
        db.weeklyDayRules,
        db.dateScheduleOverrides,
        db.dailyExerciseLogs,
        db.workoutSessions,
        db.workoutSessionExercises,
        db.workoutSets,
        db.userProfileGoal,
        db.bodyMetricEntries,
        db.appSettings,
        db.databaseMetadata,
      ],
      async () => {
        await Promise.all([
          db.workoutSplits.clear(),
          db.exerciseItems.clear(),
          db.weeklyDayRules.clear(),
          db.dateScheduleOverrides.clear(),
          db.dailyExerciseLogs.clear(),
          db.workoutSessions.clear(),
          db.workoutSessionExercises.clear(),
          db.workoutSets.clear(),
          db.userProfileGoal.clear(),
          db.bodyMetricEntries.clear(),
          db.appSettings.clear(),
          db.databaseMetadata.clear(),
        ]);
      }
    );
    await ensureDatabaseInitialized(db);
  },
};
