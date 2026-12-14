import type { Transaction } from 'dexie';
import type {
  AppSettings,
  DatabaseMetadata,
  ExerciseItem,
  UserProfileGoal,
  WorkoutSession,
} from '../../core/types';
import { APP_VERSION, CURRENT_DB_VERSION } from './schema';

export function normalizeExerciseV1ToV2(item: Partial<ExerciseItem>): ExerciseItem {
  const now = new Date().toISOString();
  return {
    id: item.id ?? '',
    splitId: item.splitId ?? '',
    name: item.name ?? 'Latihan',
    targetSets: typeof item.targetSets === 'number' && item.targetSets > 0 ? item.targetSets : 3,
    targetReps: item.targetReps ?? '8-12',
    weightKg: typeof item.weightKg === 'number' && item.weightKg >= 0 ? item.weightKg : 0,
    loadType: item.loadType === 'bodyweight' ? 'bodyweight' : 'external',
    variations: Array.isArray(item.variations) ? item.variations : [],
    activeVariationId: item.activeVariationId ?? null,
    notes: item.notes ?? '',
    sortOrder: typeof item.sortOrder === 'number' ? item.sortOrder : 0,
    isArchived: Boolean(item.isArchived),
    createdAt: item.createdAt ?? now,
    updatedAt: item.updatedAt ?? now,
  };
}

export function normalizeExerciseV4ToV5(record: Partial<ExerciseItem>): Partial<ExerciseItem> {
  return {
    ...record,
    loadType: record.loadType === 'bodyweight' ? 'bodyweight' : 'external',
  };
}

export function buildDefaultSettings(nowIso: string): AppSettings {
  return {
    id: 'default',
    theme: 'dark',
    countRestDaysInDiscipline: true,
    defaultRestTimerSeconds: 90,
    backupReminderIntervalDays: 7,
    lastBackupAt: null,
    updatedAt: nowIso,
  };
}

export function buildDefaultProfileGoal(todayKey: string, nowIso: string): UserProfileGoal {
  return {
    id: 'default',
    displayName: 'Atlet Pribadi',
    gender: null,
    age: null,
    currentWeightKg: null,
    currentHeightCm: null,
    targetWeightKg: null,
    targetHeightCm: null,
    targetDurationWeeks: null,
    trackingStartDate: todayKey,
    updatedAt: nowIso,
  };
}

export function buildDatabaseMetadata(nowIso: string, seededAt?: string): DatabaseMetadata {
  return {
    id: 'meta',
    schemaVersion: CURRENT_DB_VERSION,
    appVersion: APP_VERSION,
    seededAt: seededAt ?? nowIso,
    lastMigratedAt: nowIso,
  };
}

/**
 * Pure non-destructive v2 -> v3 normalization for workoutSessions.
 * Preserves all existing session data and never invents historical ratings.
 */
export function normalizeSessionV2ToV3(session: WorkoutSession): WorkoutSession {
  if (session.rating === undefined) {
    return session;
  }
  if (
    session.rating !== null &&
    (!Number.isInteger(session.rating) || session.rating < 1 || session.rating > 5)
  ) {
    return { ...session, rating: null };
  }
  return session;
}

export async function migrateV1ToV2(tx: Transaction, todayKey: string): Promise<void> {
  const nowIso = new Date().toISOString();

  await tx.table('exerciseItems').toCollection().modify((item: Partial<ExerciseItem>) => {
    const normalized = normalizeExerciseV1ToV2(item);
    Object.assign(item, normalized);
  });

  const existingSettings = await tx.table('appSettings').get('default');
  if (!existingSettings) {
    await tx.table('appSettings').put(buildDefaultSettings(nowIso));
  }

  const existingProfile = await tx.table('userProfileGoal').get('default');
  if (!existingProfile) {
    await tx.table('userProfileGoal').put(buildDefaultProfileGoal(todayKey, nowIso));
  }

  await tx.table('databaseMetadata').put(buildDatabaseMetadata(nowIso));
}

export async function migrateV2ToV3(tx: Transaction): Promise<void> {
  const nowIso = new Date().toISOString();
  const existingMeta = (await tx.table('databaseMetadata').get('meta')) as
    | DatabaseMetadata
    | undefined;

  await tx.table('workoutSessions').toCollection().modify((sess: WorkoutSession) => {
    const normalized = normalizeSessionV2ToV3(sess);
    if (normalized.rating !== sess.rating) {
      sess.rating = normalized.rating;
    }
  });

  await tx
    .table('databaseMetadata')
    .put(buildDatabaseMetadata(nowIso, existingMeta?.seededAt ?? nowIso));
}

export async function migrateV3ToV4(tx: Transaction): Promise<void> {
  const nowIso = new Date().toISOString();
  const existingMeta = (await tx.table('databaseMetadata').get('meta')) as
    | DatabaseMetadata
    | undefined;
  await tx.table('userProfileGoal').toCollection().modify((profile: Partial<UserProfileGoal>) => {
    Object.assign(profile, normalizeProfileV3ToV4(profile));
  });
  await tx
    .table('databaseMetadata')
    .put(buildDatabaseMetadata(nowIso, existingMeta?.seededAt ?? nowIso));
}

export async function migrateV4ToV5(tx: Transaction): Promise<void> {
  const nowIso = new Date().toISOString();
  const existingMeta = (await tx.table('databaseMetadata').get('meta')) as
    | DatabaseMetadata
    | undefined;
  await tx.table('exerciseItems').toCollection().modify((item: Partial<ExerciseItem>) => {
    Object.assign(item, normalizeExerciseV4ToV5(item));
  });
  await tx
    .table('databaseMetadata')
    .put(buildDatabaseMetadata(nowIso, existingMeta?.seededAt ?? nowIso));
}

export function normalizeProfileV3ToV4(
  profile: Partial<UserProfileGoal>
): Partial<UserProfileGoal> {
  return { ...profile, gender: profile.gender ?? null };
}
