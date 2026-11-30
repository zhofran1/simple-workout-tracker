import { backupPayloadSchema } from '../../core/validation';
import type { BackupPayload } from '../../core/types';
import { BACKUP_FORMAT_VERSION, BACKUP_SCHEMA_VERSION } from '../database/schema';

export interface BackupPreview {
  exportedAt: string;
  backupVersion: number;
  schemaVersion: number;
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

export function buildBackupPayload(
  data: BackupPayload['data'],
  nowIso = new Date().toISOString()
): BackupPayload {
  return {
    format: 'latihanku-backup',
    backupVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: nowIso,
    data,
  };
}

export function parseAndValidateBackupJson(rawText: string): {
  payload: BackupPayload;
  preview: BackupPreview;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('File cadangan rusak atau bukan format JSON yang valid.');
  }

  const result = backupPayloadSchema.safeParse(parsed);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const path = firstIssue?.path?.length ? ` (${firstIssue.path.join('.')})` : '';
    throw new Error(
      `${firstIssue?.message ?? 'Struktur file cadangan tidak sesuai dengan format LatihanKu.'}${path}`
    );
  }

  const payload = result.data as unknown as BackupPayload;

  if (payload.backupVersion > BACKUP_FORMAT_VERSION) {
    throw new Error(
      `Versi cadangan (${payload.backupVersion}) lebih baru dari versi aplikasi ini.`
    );
  }

  // Validate relational foreign-key integrity within workout sessions
  const sessionIds = new Set(payload.data.workoutSessions.map((s) => s.id));
  const sessionExerciseIds = new Set(payload.data.workoutSessionExercises.map((se) => se.id));

  for (const se of payload.data.workoutSessionExercises) {
    if (!sessionIds.has(se.sessionId)) {
      throw new Error(
        `Relasi sesi tidak valid: workoutSessionExercises "${se.id}" merujuk sessionId "${se.sessionId}" yang tidak ada.`
      );
    }
  }

  for (const st of payload.data.workoutSets) {
    if (!sessionIds.has(st.sessionId) || !sessionExerciseIds.has(st.sessionExerciseId)) {
      throw new Error(
        `Relasi set tidak valid: workoutSets "${st.id}" merujuk sesi atau gerakan sesi yang tidak ada.`
      );
    }
  }

  const preview: BackupPreview = {
    exportedAt: payload.exportedAt,
    backupVersion: payload.backupVersion,
    schemaVersion: payload.schemaVersion,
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

  return { payload, preview };
}

export function mergeRecordsByKey<T>(
  existing: T[],
  incoming: T[],
  getKey: (item: T) => string | number
): {
  merged: T[];
  added: number;
  updated: number;
} {
  const map = new Map<string | number, T>();
  for (const item of existing) {
    map.set(getKey(item), item);
  }

  let added = 0;
  let updated = 0;
  const seenIncomingKeys = new Set<string | number>();

  for (const item of incoming) {
    const key = getKey(item);
    if (seenIncomingKeys.has(key)) {
      map.set(key, item);
      continue;
    }
    seenIncomingKeys.add(key);
    if (map.has(key)) {
      updated += 1;
    } else {
      added += 1;
    }
    map.set(key, item);
  }

  return {
    merged: Array.from(map.values()),
    added,
    updated,
  };
}
