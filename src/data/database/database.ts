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
  migrateV3ToV4,
  migrateV4ToV5,
} from './migrations';
import {
  DEXIE_STORES_V1,
  DEXIE_STORES_V2,
  DEXIE_STORES_V3,
  DEXIE_STORES_V4,
  DEXIE_STORES_V5,
} from './schema';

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
    this.version(4)
      .stores(DEXIE_STORES_V4)
      .upgrade((tx) => migrateV3ToV4(tx));
    this.version(5)
      .stores(DEXIE_STORES_V5)
      .upgrade((tx) => migrateV4ToV5(tx));
  }
}

export const db = new LatihanKuDatabase();

let initPromise: Promise<void> | null = null;

/**
 * Initializes empty database defaults on first run.
 * Workout programs are created by the user, so this never seeds starter splits.
 */
export async function ensureDatabaseInitialized(
  database: LatihanKuDatabase = db,
  force = false
): Promise<void> {
  if (initPromise && database === db && !force) {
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
        database.dateScheduleOverrides,
        database.dailyExerciseLogs,
        database.workoutSessionExercises,
        database.userProfileGoal,
        database.appSettings,
        database.databaseMetadata,
      ],
      async () => {
        const meta = await database.databaseMetadata.get('meta');
        const starterSplitIds = new Set(['split_push', 'split_pull', 'split_legs']);
        const starterExerciseIds = ['ex_bench_press', 'ex_lat_pulldown', 'ex_squat'];

        const weeklyRules = await database.weeklyDayRules.toArray();
        for (const rule of weeklyRules) {
          if (rule.splitId && starterSplitIds.has(rule.splitId)) {
            await database.weeklyDayRules.update(rule.dayOfWeek, {
              splitId: null,
              isRestDay: false,
              updatedAt: nowIso,
            });
          }
        }

        const dateOverrides = await database.dateScheduleOverrides.toArray();
        for (const override of dateOverrides) {
          if (override.splitId && starterSplitIds.has(override.splitId)) {
            await database.dateScheduleOverrides.put({
              ...override,
              splitId: null,
              isRestDay: false,
              splitNameSnapshot: undefined,
              expectedExerciseIdsSnapshot: undefined,
              updatedAt: nowIso,
            });
          }
        }

        for (const exerciseId of starterExerciseIds) {
          const exercise = await database.exerciseItems.get(exerciseId);
          if (!exercise) continue;
          const logCount = await database.dailyExerciseLogs.where('exerciseId').equals(exerciseId).count();
          const sessionRefCount = await database.workoutSessionExercises
            .where('exerciseId')
            .equals(exerciseId)
            .count();
          if (logCount > 0 || sessionRefCount > 0) {
            await database.exerciseItems.update(exerciseId, {
              isArchived: true,
              updatedAt: nowIso,
            });
          } else {
            await database.exerciseItems.delete(exerciseId);
          }
        }
        await database.workoutSplits.bulkDelete(Array.from(starterSplitIds));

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
