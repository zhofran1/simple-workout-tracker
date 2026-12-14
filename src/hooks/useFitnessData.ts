import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, ensureDatabaseInitialized } from '../data/database/database';
import { getMonthRangeKeys, getWeekRangeKeys, parseDateKey, todayDateKey } from '../core/dateKey';
import {
  calculateDisciplineSummary,
  calculateStreaks,
  evaluateDayDiscipline,
  type DisciplineCalculatorInput,
} from '../core/discipline';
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
} from '../core/types';

export interface FitnessSnapshot {
  isReady: boolean;
  todayKey: string;
  splits: WorkoutSplit[];
  exercises: ExerciseItem[];
  activeExercises: ExerciseItem[];
  weeklyRules: WeeklyDayRule[];
  dateOverrides: DateScheduleOverride[];
  dailyLogs: DailyExerciseLog[];
  workoutSessions: WorkoutSession[];
  workoutSessionExercises: WorkoutSessionExercise[];
  workoutSets: WorkoutSet[];
  profile: UserProfileGoal | null;
  bodyMetrics: BodyMetricEntry[];
  settings: AppSettings | null;
  metadata: DatabaseMetadata | null;
}

export function useFitnessData() {
  const [initialized, setInitialized] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [dataRevision, setDataRevision] = useState(0);

  useEffect(() => {
    let active = true;
    ensureDatabaseInitialized()
      .then(() => {
        if (active) setInitialized(true);
      })
      .catch((err) => {
        if (active) {
          setInitError(err instanceof Error ? err.message : 'Gagal membuka database lokal.');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const raw = useLiveQuery(async () => {
    if (!initialized) return null;
    const [
      splits,
      exercises,
      weeklyRules,
      dateOverrides,
      dailyLogs,
      workoutSessions,
      workoutSessionExercises,
      workoutSets,
      profile,
      bodyMetrics,
      settings,
      metadata,
    ] = await Promise.all([
      db.workoutSplits.orderBy('sortOrder').toArray(),
      db.exerciseItems.orderBy('sortOrder').toArray(),
      db.weeklyDayRules.orderBy('dayOfWeek').toArray(),
      db.dateScheduleOverrides.toArray(),
      db.dailyExerciseLogs.toArray(),
      db.workoutSessions.orderBy('startedAt').reverse().toArray(),
      db.workoutSessionExercises.orderBy('sortOrder').toArray(),
      db.workoutSets.orderBy('setNumber').toArray(),
      db.userProfileGoal.get('default'),
      db.bodyMetricEntries.toArray(),
      db.appSettings.get('default'),
      db.databaseMetadata.get('meta'),
    ]);

    return {
      splits,
      exercises,
      weeklyRules,
      dateOverrides: dateOverrides.sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
      dailyLogs,
      workoutSessions,
      workoutSessionExercises,
      workoutSets,
      profile: profile ?? null,
      bodyMetrics: bodyMetrics.sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
      settings: settings ?? null,
      metadata: metadata ?? null,
    };
  }, [initialized, dataRevision]);

  const todayKey = todayDateKey();

  const derived = useMemo(() => {
    if (!raw) return null;
    const calcInput: DisciplineCalculatorInput = {
      splits: raw.splits,
      exercises: raw.exercises,
      weeklyRules: raw.weeklyRules,
      dateOverrides: raw.dateOverrides,
      dailyLogs: raw.dailyLogs,
      workoutSessions: raw.workoutSessions,
      countRestDaysInDiscipline: true,
    };

    const todayEval = evaluateDayDiscipline(todayKey, todayKey, calcInput);
    const trackingStart = raw.profile?.trackingStartDate ?? todayKey;
    const streaks = calculateStreaks(trackingStart, todayKey, calcInput);

    const todayDate = parseDateKey(todayKey);
    const weekRange = getWeekRangeKeys(todayKey);
    const monthRange = getMonthRangeKeys(todayDate.getFullYear(), todayDate.getMonth() + 1);

    const weeklyDiscipline = calculateDisciplineSummary(
      weekRange.start,
      weekRange.end,
      todayKey,
      calcInput,
      trackingStart
    );
    const monthlyDiscipline = calculateDisciplineSummary(
      monthRange.start,
      monthRange.end,
      todayKey,
      calcInput,
      trackingStart
    );

    const completedSessions = raw.workoutSessions.filter((s) => s.status === 'completed');
    const inProgressSession = raw.workoutSessions.find((s) => s.status === 'in_progress') ?? null;

    return {
      calcInput,
      todayEval,
      streaks,
      weeklyDiscipline,
      monthlyDiscipline,
      completedSessions,
      inProgressSession,
    };
  }, [raw, todayKey]);

  return {
    isReady: initialized && raw !== null && raw !== undefined,
    initError,
    todayKey,
    refreshData: () => setDataRevision((revision) => revision + 1),
    data: raw
      ? {
          isReady: true,
          todayKey,
          ...raw,
          activeExercises: raw.exercises.filter((e) => !e.isArchived),
        }
      : null,
    derived,
  };
}
