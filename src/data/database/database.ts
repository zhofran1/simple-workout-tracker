import Dexie, { type Table } from 'dexie';
import { todayDateKey } from '../../core/dateKey';
import type {
  AppSettings,
  BodyMetricEntry,
  DailyExerciseLog,
  DatabaseMetadata,
  DateScheduleOverride,
  ExerciseItem,
  UserProfileGoal,
  WeeklyDayRule,
  WorkoutSession,
  WorkoutSessionExercise,
  WorkoutSet,
  WorkoutSplit,
} from '../../core/types';
import {
  buildDatabaseMetadata,
  buildDefaultProfileGoal,
  buildDefaultSettings,
  migrateV1ToV2,
  migrateV2ToV3,
} from './migrations';
import { DEXIE_STORES_V1, DEXIE_STORES_V2, DEXIE_STORES_V3 } from './schema';

export class LatihanKuDatabase extends Dexie {
  workoutSplits!: Table<WorkoutSplit, string>;
  exerciseItems!: Table<ExerciseItem, string>;
  weeklyDayRules!: Table<WeeklyDayRule, number>;
  dateScheduleOverrides!: Table<DateScheduleOverride, string>;
  dailyExerciseLogs!: Table<DailyExerciseLog, string>;
  userProfileGoal!: Table<UserProfileGoal, string>;
  bodyMetricEntries!: Table<BodyMetricEntry, string>;
  workoutSessions!: Table<WorkoutSession, string>;
  workoutSessionExercises!: Table<WorkoutSessionExercise, string>;
  workoutSets!: Table<WorkoutSet, string>;
  appSettings!: Table<AppSettings, string>;
  databaseMetadata!: Table<DatabaseMetadata, string>;

  constructor(dbName = 'latihanku_db') {
    super(dbName);
    this.version(1).stores(DEXIE_STORES_V1);
    this.version(2)
      .stores(DEXIE_STORES_V2)
      .upgrade((tx) => migrateV1ToV2(tx, todayDateKey()));
    this.version(3)
      .stores(DEXIE_STORES_V3)
      .upgrade((tx) => migrateV2ToV3(tx));
  }
}

export const db = new LatihanKuDatabase();

let initPromise: Promise<void> | null = null;

/**
 * Initializes empty database defaults on first run.
 * Seeds starter program structure only when database is genuinely empty.
 */
export async function ensureDatabaseInitialized(database: LatihanKuDatabase = db): Promise<void> {
  if (initPromise && database === db) {
    return initPromise;
  }

  const run = async () => {
    const nowIso = new Date().toISOString();
    const todayKey = todayDateKey();

    await database.transaction(
      'rw',
      [
        database.workoutSplits,
        database.exerciseItems,
        database.weeklyDayRules,
        database.userProfileGoal,
        database.appSettings,
        database.databaseMetadata,
      ],
      async () => {
        const meta = await database.databaseMetadata.get('meta');
        const splitCount = await database.workoutSplits.count();

        if (!meta && splitCount === 0) {
          const splits: WorkoutSplit[] = [
            {
              id: 'split_push',
              name: 'Push (Dada, Bahu, Trisep)',
              color: 'emerald',
              description: 'Fokus otot dorong tubuh bagian atas.',
              sortOrder: 0,
              createdAt: nowIso,
              updatedAt: nowIso,
            },
            {
              id: 'split_pull',
              name: 'Pull (Punggung, Bisep)',
              color: 'sky',
              description: 'Fokus tarikan punggung dan lengan depan.',
              sortOrder: 1,
              createdAt: nowIso,
              updatedAt: nowIso,
            },
            {
              id: 'split_legs',
              name: 'Legs (Kaki & Core)',
              color: 'amber',
              description: 'Fondasi tubuh bagian bawah dan inti.',
              sortOrder: 2,
              createdAt: nowIso,
              updatedAt: nowIso,
            },
          ];

          const exercises: ExerciseItem[] = [
            {
              id: 'ex_bench_press',
              splitId: 'split_push',
              name: 'Bench Press',
              targetSets: 4,
              targetReps: '8-10',
              weightKg: 40,
              variations: [
                { id: 'var_bp_barbell', name: 'Barbell Flat Bench Press' },
                { id: 'var_bp_dumbbell', name: 'Dumbbell Flat Press' },
              ],
              activeVariationId: 'var_bp_barbell',
              notes: '',
              sortOrder: 0,
              isArchived: false,
              createdAt: nowIso,
              updatedAt: nowIso,
            },
            {
              id: 'ex_lat_pulldown',
              splitId: 'split_pull',
              name: 'Pull Up / Lat Pulldown',
              targetSets: 4,
              targetReps: '8-12',
              weightKg: 0,
              variations: [
                { id: 'var_lat_bw', name: 'Bodyweight Pull-Up' },
                { id: 'var_lat_wide', name: 'Wide-Grip Lat Pulldown' },
              ],
              activeVariationId: 'var_lat_bw',
              notes: '',
              sortOrder: 0,
              isArchived: false,
              createdAt: nowIso,
              updatedAt: nowIso,
            },
            {
              id: 'ex_squat',
              splitId: 'split_legs',
              name: 'Squat',
              targetSets: 4,
              targetReps: '8-12',
              weightKg: 40,
              variations: [
                { id: 'var_sq_goblet', name: 'Goblet Squat' },
                { id: 'var_sq_back', name: 'Barbell Back Squat' },
              ],
              activeVariationId: 'var_sq_goblet',
              notes: '',
              sortOrder: 0,
              isArchived: false,
              createdAt: nowIso,
              updatedAt: nowIso,
            },
          ];

          const weeklyRules: WeeklyDayRule[] = [
            { dayOfWeek: 1, splitId: 'split_push', isRestDay: false, updatedAt: nowIso },
            { dayOfWeek: 2, splitId: 'split_pull', isRestDay: false, updatedAt: nowIso },
            { dayOfWeek: 3, splitId: null, isRestDay: true, updatedAt: nowIso },
            { dayOfWeek: 4, splitId: 'split_legs', isRestDay: false, updatedAt: nowIso },
            { dayOfWeek: 5, splitId: 'split_push', isRestDay: false, updatedAt: nowIso },
            { dayOfWeek: 6, splitId: 'split_pull', isRestDay: false, updatedAt: nowIso },
            { dayOfWeek: 7, splitId: null, isRestDay: true, updatedAt: nowIso },
          ];

          await database.workoutSplits.bulkPut(splits);
          await database.exerciseItems.bulkPut(exercises);
          await database.weeklyDayRules.bulkPut(weeklyRules);
        }

        const existingProfile = await database.userProfileGoal.get('default');
        if (!existingProfile) {
          await database.userProfileGoal.put(buildDefaultProfileGoal(todayKey, nowIso));
        }

        const existingSettings = await database.appSettings.get('default');
        if (!existingSettings) {
          await database.appSettings.put(buildDefaultSettings(nowIso));
        }

        if (!meta) {
          await database.databaseMetadata.put(buildDatabaseMetadata(nowIso, nowIso));
        }
      }
    );
  };

  if (database === db) {
    initPromise = run();
    return initPromise;
  }
  return run();
}
