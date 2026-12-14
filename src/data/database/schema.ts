export const CURRENT_DB_VERSION = 5;
export const BACKUP_FORMAT_VERSION = 2;
export const BACKUP_SCHEMA_VERSION = 3;
export const APP_VERSION = '2.1.0';

export const DEXIE_STORES_V1 = {
  workoutSplits: 'id, sortOrder, name',
  exerciseItems: 'id, splitId, sortOrder, name',
  weeklyDayRules: 'dayOfWeek, splitId',
  dateScheduleOverrides: 'dateKey, splitId',
  dailyExerciseLogs: 'id, dateKey, exerciseId, splitId, [dateKey+exerciseId]',
  userProfileGoal: 'id',
  bodyMetricEntries: 'id, dateKey',
};

export const DEXIE_STORES_V2 = {
  ...DEXIE_STORES_V1,
  workoutSessions: 'id, dateKey, splitId, status, startedAt',
  workoutSessionExercises: 'id, sessionId, exerciseId, sortOrder',
  workoutSets: 'id, sessionExerciseId, sessionId, setNumber',
  appSettings: 'id',
  databaseMetadata: 'id',
};

export const DEXIE_STORES_V3 = {
  ...DEXIE_STORES_V2,
};

export const DEXIE_STORES_V4 = {
  ...DEXIE_STORES_V3,
};

export const DEXIE_STORES_V5 = {
  ...DEXIE_STORES_V4,
};
