import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildBackupPayload,
  mergeRecordsByKey,
  parseAndValidateBackupJson,
} from './backupLogic';
import {
  normalizeExerciseV1ToV2,
  normalizeExerciseV4ToV5,
  normalizeProfileV3ToV4,
  normalizeSessionV2ToV3,
} from '../database/migrations';

const SYNTHETIC_BACKUP_PATH = path.resolve(
  process.cwd(),
  'src/data/backup/fixtures/synthetic-backup-v2.json'
);

test('synthetic v2 backup JSON parses, preserves IDs/snapshots/nulls/archived, and round-trips identically', () => {
  const rawJson = fs.readFileSync(SYNTHETIC_BACKUP_PATH, 'utf8');
  const { payload, preview } = parseAndValidateBackupJson(rawJson);

  assert.equal(payload.format, 'latihanku-backup');
  assert.equal(payload.backupVersion, 2);
  assert.equal(payload.schemaVersion, 2);
  assert.equal(payload.data.userProfileGoal[0]?.gender, undefined);
  assert.equal(payload.data.exerciseItems[0]?.loadType, 'external');
  assert.equal(normalizeProfileV3ToV4(payload.data.userProfileGoal[0] ?? {}).gender, null);
  assert.deepEqual(preview.counts, {
    splits: 3,
    exercises: 15,
    weeklyRules: 7,
    dateOverrides: 3,
    dailyLogs: 35,
    workoutSessions: 4,
    workoutSessionExercises: 22,
    workoutSets: 70,
    userProfileGoal: 1,
    bodyMetrics: 4,
    appSettings: 1,
  });

  // Preserves archived exercise without dropping or unarchiving it
  const archivedEx = payload.data.exerciseItems.find((e) => e.isArchived);
  assert.ok(archivedEx);
  assert.match(archivedEx.name, /^Sample Exercise \d+$/);
  assert.equal(archivedEx.isArchived, true);
  assert.equal(archivedEx.activeVariationId, null);

  const sampleSession = payload.data.workoutSessions.find(
    (s) => s.notes === 'Synthetic form note.'
  );
  assert.ok(sampleSession);
  assert.equal(sampleSession.rating, undefined);

  const shortSession = payload.data.workoutSessions.find(
    (s) => s.durationSeconds === 1 && s.totalVolumeKg === 0
  );
  assert.ok(shortSession);
  assert.match(shortSession.splitNameSnapshot, /^Sample Plan \d+$/);

  for (const sess of payload.data.workoutSessions) {
    assert.equal(sess.rating, undefined);
    const migrated = normalizeSessionV2ToV3(sess);
    assert.equal(migrated.rating, undefined);
  }

  // Preserves incomplete sets (completed: false, completedAt: null) and null bodyFatPercent
  const incompleteSets = payload.data.workoutSets.filter((st) => !st.completed);
  assert.ok(incompleteSets.length > 0);
  for (const st of incompleteSets) {
    assert.equal(st.completedAt, null);
  }
  const metricWithBf = payload.data.bodyMetricEntries.find((m) => m.dateKey === '2026-01-02');
  assert.equal(metricWithBf?.bodyFatPercent, 19);
  assert.equal(metricWithBf?.waistCm, null);
  assert.ok(payload.data.bodyMetricEntries.some((m) => m.bodyFatPercent === null));

  // Round-trip export -> parse preserves all 11 arrays identically
  const reexported = buildBackupPayload(payload.data, payload.exportedAt);
  const { payload: reparsed } = parseAndValidateBackupJson(JSON.stringify(reexported));
  assert.deepEqual(reparsed.data, payload.data);
});

test('backup round-trip preserves session ratings and bodyweight load snapshots', () => {
  const payload = buildBackupPayload({
    workoutSplits: [
      {
        id: 's1',
        name: 'Upper / Core',
        color: 'emerald',
        description: '',
        sortOrder: 0,
        createdAt: '2026-11-30T00:00:00.000Z',
        updatedAt: '2026-11-30T00:00:00.000Z',
      },
    ],
    exerciseItems: [
      {
        id: 'ex_bw',
        splitId: 's1',
        name: 'Push Up',
        targetSets: 3,
        targetReps: '12',
        weightKg: 5,
        loadType: 'bodyweight',
        variations: [],
        activeVariationId: null,
        notes: '',
        sortOrder: 0,
        createdAt: '2026-11-30T00:00:00.000Z',
        updatedAt: '2026-11-30T00:00:00.000Z',
      },
    ],
    weeklyDayRules: [],
    dateScheduleOverrides: [],
    dailyExerciseLogs: [],
    workoutSessions: [
      {
        id: 'sess_rated',
        dateKey: '2026-11-30',
        splitId: 's1',
        splitNameSnapshot: 'Upper / Core',
        startedAt: '2026-11-30T06:00:00.000Z',
        completedAt: '2026-11-30T06:45:00.000Z',
        durationSeconds: 2700,
        totalVolumeKg: 1200,
        bodyWeightKgSnapshot: 70,
        notes: 'Solid form',
        rating: 4,
        status: 'completed',
      },
    ],
    workoutSessionExercises: [
      {
        id: 'sex_bw',
        sessionId: 'sess_rated',
        exerciseId: 'ex_bw',
        exerciseNameSnapshot: 'Push Up',
        loadTypeSnapshot: 'bodyweight',
        additionalWeightKgSnapshot: 5,
        variationNameSnapshot: null,
        targetSets: 3,
        targetReps: '12',
        sortOrder: 0,
        notes: '',
      },
    ],
    workoutSets: [],
    userProfileGoal: [
      {
        id: 'default',
        displayName: 'Atlet',
        gender: 'non_binary',
        age: 30,
        currentWeightKg: 70,
        currentHeightCm: 175,
        targetWeightKg: null,
        targetHeightCm: null,
        targetDurationWeeks: null,
        trackingStartDate: '2026-11-30',
        updatedAt: '2026-11-30T00:00:00.000Z',
      },
    ],
    bodyMetricEntries: [],
    appSettings: [],
  });

  const { payload: reparsed } = parseAndValidateBackupJson(JSON.stringify(payload));
  assert.equal(reparsed.data.workoutSessions[0]?.rating, 4);
  assert.equal(reparsed.data.workoutSessions[0]?.bodyWeightKgSnapshot, 70);
  assert.equal(reparsed.data.exerciseItems[0]?.loadType, 'bodyweight');
  assert.equal(reparsed.data.workoutSessionExercises[0]?.additionalWeightKgSnapshot, 5);
  assert.equal(reparsed.data.userProfileGoal[0]?.gender, 'non_binary');
});

test('parseAndValidateBackupJson rejects corrupted JSON, broken FKs, and out-of-range ratings', () => {
  assert.throws(() => parseAndValidateBackupJson('{not valid json'), /JSON/);
  assert.throws(() => parseAndValidateBackupJson(JSON.stringify({ format: 'wrong' })), /format/i);

  const brokenFkBySessionExercise = buildBackupPayload({
    workoutSplits: [],
    exerciseItems: [],
    weeklyDayRules: [],
    dateScheduleOverrides: [],
    dailyExerciseLogs: [],
    workoutSessions: [],
    workoutSessionExercises: [
      {
        id: 'sex_orphan',
        sessionId: 'sess_missing',
        exerciseId: 'ex1',
        exerciseNameSnapshot: 'Squat',
        variationNameSnapshot: null,
        targetSets: 3,
        targetReps: '8',
        sortOrder: 0,
        notes: '',
      },
    ],
    workoutSets: [],
    userProfileGoal: [],
    bodyMetricEntries: [],
    appSettings: [],
  });
  assert.throws(
    () => parseAndValidateBackupJson(JSON.stringify(brokenFkBySessionExercise)),
    /Relasi sesi tidak valid/
  );

  const brokenFkBySet = buildBackupPayload({
    workoutSplits: [],
    exerciseItems: [],
    weeklyDayRules: [],
    dateScheduleOverrides: [],
    dailyExerciseLogs: [],
    workoutSessions: [
      {
        id: 'sess_1',
        dateKey: '2026-11-30',
        splitId: null,
        splitNameSnapshot: 'Free',
        startedAt: '2026-11-30T06:00:00.000Z',
        completedAt: '2026-11-30T06:30:00.000Z',
        durationSeconds: 1800,
        totalVolumeKg: 0,
        notes: '',
        status: 'completed',
      },
    ],
    workoutSessionExercises: [],
    workoutSets: [
      {
        id: 'set_orphan',
        sessionExerciseId: 'sex_missing',
        sessionId: 'sess_1',
        setNumber: 1,
        reps: 10,
        weightKg: 20,
        completed: true,
        restSeconds: 60,
        completedAt: '2026-11-30T06:10:00.000Z',
      },
    ],
    userProfileGoal: [],
    bodyMetricEntries: [],
    appSettings: [],
  });
  assert.throws(
    () => parseAndValidateBackupJson(JSON.stringify(brokenFkBySet)),
    /Relasi set tidak valid/
  );

  const invalidRating = buildBackupPayload({
    workoutSplits: [],
    exerciseItems: [],
    weeklyDayRules: [],
    dateScheduleOverrides: [],
    dailyExerciseLogs: [],
    workoutSessions: [
      {
        id: 'sess_bad_rating',
        dateKey: '2026-11-30',
        splitId: null,
        splitNameSnapshot: 'Free',
        startedAt: '2026-11-30T06:00:00.000Z',
        completedAt: '2026-11-30T06:30:00.000Z',
        durationSeconds: 1800,
        totalVolumeKg: 0,
        notes: '',
        rating: 6,
        status: 'completed',
      },
    ],
    workoutSessionExercises: [],
    workoutSets: [],
    userProfileGoal: [],
    bodyMetricEntries: [],
    appSettings: [],
  });
  assert.throws(() => parseAndValidateBackupJson(JSON.stringify(invalidRating)));
});

test('mergeRecordsByKey handles duplicate incoming records without duplication', () => {
  const existing = [{ id: 'a', val: 1 }, { id: 'b', val: 2 }];
  const incoming = [{ id: 'b', val: 20 }, { id: 'c', val: 3 }, { id: 'c', val: 30 }];
  const result = mergeRecordsByKey(existing, incoming, (x) => x.id);
  assert.equal(result.added, 1);
  assert.equal(result.updated, 1);
  assert.equal(result.merged.length, 3);
  assert.equal(result.merged.find((x) => x.id === 'c')?.val, 30);
});

test('normalizeExerciseV1ToV2 fills missing v2 fields safely', () => {
  const migrated = normalizeExerciseV1ToV2({ id: 'ex1', splitId: 's1', name: 'Squat' });
  assert.equal(migrated.targetSets, 3);
  assert.equal(migrated.targetReps, '8-12');
  assert.equal(migrated.isArchived, false);
  assert.equal(migrated.loadType, 'external');
  assert.deepEqual(migrated.variations, []);
});

test('normalizeExerciseV4ToV5 preserves bodyweight and defaults old exercises to external load', () => {
  assert.equal(normalizeExerciseV4ToV5({ loadType: 'bodyweight' }).loadType, 'bodyweight');
  assert.equal(normalizeExerciseV4ToV5({}).loadType, 'external');
});
