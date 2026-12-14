import {
  addDaysToKey,
  compareDateKeys,
  getDateKeysBetween,
  getIsoDayOfWeek,
} from './dateKey';
import {
  DisciplineStatus,
  type DailyExerciseLog,
  type DateScheduleOverride,
  type DayDisciplineEvaluation,
  type DisciplineSummary,
  type ExerciseItem,
  type ResolvedDaySchedule,
  type StreakResult,
  type WeeklyDayRule,
  type WorkoutSession,
  type WorkoutSplit,
} from './types';

export interface DisciplineCalculatorInput {
  splits: WorkoutSplit[];
  exercises: ExerciseItem[];
  weeklyRules: WeeklyDayRule[];
  dateOverrides: DateScheduleOverride[];
  dailyLogs: DailyExerciseLog[];
  workoutSessions?: WorkoutSession[];
  countRestDaysInDiscipline?: boolean;
}

export interface WeeklyDisciplineTrendPoint {
  weekStart: string;
  disciplinePercent: number | null;
  completedSessions: number;
  streak: number | null;
  volumeKg: number;
}

export function calculateWeeklyDisciplineTrend(
  todayKey: string,
  trackingStartDate: string,
  input: DisciplineCalculatorInput,
  sessions: WorkoutSession[]
): WeeklyDisciplineTrendPoint[] {
  const weekCount = 12;
  const mondayOffset = getIsoDayOfWeek(todayKey) - 1;
  const firstWeekStart = addDaysToKey(todayKey, -mondayOffset);
  const inputWithSessions = { ...input, workoutSessions: sessions };

  return Array.from({ length: weekCount }, (_, index) => {
    const start = addDaysToKey(firstWeekStart, (index - weekCount + 1) * 7);
    const end = addDaysToKey(start, 6);
    const asOf = end > todayKey ? todayKey : end;
    const hasTrackingData = asOf >= trackingStartDate;
    const discipline = hasTrackingData
      ? calculateDisciplineSummary(start, asOf, asOf, inputWithSessions, trackingStartDate)
      : null;
    const completedSessions = sessions.filter(
      (session) =>
        session.status === 'completed' && session.dateKey >= start && session.dateKey <= asOf
    );

    return {
      weekStart: start,
      disciplinePercent:
        discipline && discipline.totalEvaluatedDays > 0 ? discipline.percentage : null,
      completedSessions: completedSessions.length,
      streak: hasTrackingData
        ? calculateStreaks(trackingStartDate, asOf, inputWithSessions).currentStreak
        : null,
      volumeKg: completedSessions.reduce((total, session) => total + session.totalVolumeKg, 0),
    };
  });
}

export function getUniqueCompletedExerciseIds(
  logsForDate: DailyExerciseLog[]
): string[] {
  const unique = new Set<string>();
  for (const log of logsForDate) {
    if (log.completed) {
      unique.add(log.exerciseId);
    }
  }
  return Array.from(unique);
}

export function resolveDaySchedule(
  dateKey: string,
  input: DisciplineCalculatorInput
): ResolvedDaySchedule {
  const splitMap = new Map(input.splits.map((s) => [s.id, s]));
  const exercisesBySplit = new Map<string, ExerciseItem[]>();
  for (const ex of input.exercises) {
    if (ex.isArchived) continue;
    const list = exercisesBySplit.get(ex.splitId) ?? [];
    list.push(ex);
    exercisesBySplit.set(ex.splitId, list);
  }

  const override = input.dateOverrides.find((o) => o.dateKey === dateKey);
  if (override) {
    if (override.isRestDay) {
      return {
        dateKey,
        source: 'override',
        isScheduled: true,
        isRestDay: true,
        splitId: null,
        splitName: 'Hari Istirahat',
        note: override.note ?? '',
        expectedExerciseIds: [],
      };
    }

    if (override.splitId) {
      const split = splitMap.get(override.splitId);
      const splitExercises = exercisesBySplit.get(override.splitId) ?? [];
      const expectedExerciseIds =
        override.expectedExerciseIdsSnapshot && override.expectedExerciseIdsSnapshot.length > 0
          ? override.expectedExerciseIdsSnapshot
          : splitExercises.map((e) => e.id);

      return {
        dateKey,
        source: 'override',
        isScheduled: true,
        isRestDay: false,
        splitId: override.splitId,
        splitName: split?.name ?? override.splitNameSnapshot ?? 'Program Tersimpan',
        note: override.note ?? '',
        expectedExerciseIds,
      };
    }

    return {
      dateKey,
      source: 'override',
      isScheduled: false,
      isRestDay: false,
      splitId: null,
      splitName: null,
      note: override.note ?? '',
      expectedExerciseIds: [],
    };
  }

  const completedSession = (input.workoutSessions ?? []).find(
    (s) => s.dateKey === dateKey && s.status === 'completed'
  );
  if (completedSession && completedSession.splitId) {
    const split = splitMap.get(completedSession.splitId);
    const splitExercises = exercisesBySplit.get(completedSession.splitId) ?? [];
    return {
      dateKey,
      source: 'session',
      isScheduled: true,
      isRestDay: false,
      splitId: completedSession.splitId,
      splitName: split?.name ?? completedSession.splitNameSnapshot,
      note: completedSession.notes ?? '',
      expectedExerciseIds: splitExercises.map((e) => e.id),
    };
  }

  const dayOfWeek = getIsoDayOfWeek(dateKey);
  const weeklyRule = input.weeklyRules.find((r) => r.dayOfWeek === dayOfWeek);

  if (!weeklyRule) {
    return {
      dateKey,
      source: 'unscheduled',
      isScheduled: false,
      isRestDay: false,
      splitId: null,
      splitName: null,
      note: '',
      expectedExerciseIds: [],
    };
  }

  if (weeklyRule.isRestDay) {
    return {
      dateKey,
      source: 'weekly',
      isScheduled: true,
      isRestDay: true,
      splitId: null,
      splitName: 'Hari Istirahat',
      note: '',
      expectedExerciseIds: [],
    };
  }

  if (weeklyRule.splitId) {
    const split = splitMap.get(weeklyRule.splitId);
    if (!split) {
      return {
        dateKey,
        source: 'unscheduled',
        isScheduled: false,
        isRestDay: false,
        splitId: null,
        splitName: null,
        note: '',
        expectedExerciseIds: [],
      };
    }
    const splitExercises = exercisesBySplit.get(weeklyRule.splitId) ?? [];
    return {
      dateKey,
      source: 'weekly',
      isScheduled: true,
      isRestDay: false,
      splitId: weeklyRule.splitId,
      splitName: split.name,
      note: '',
      expectedExerciseIds: splitExercises.map((e) => e.id),
    };
  }

  return {
    dateKey,
    source: 'unscheduled',
    isScheduled: false,
    isRestDay: false,
    splitId: null,
    splitName: null,
    note: '',
    expectedExerciseIds: [],
  };
}

export function evaluateDayDiscipline(
  dateKey: string,
  todayKey: string,
  input: DisciplineCalculatorInput,
  trackingStartDate?: string
): DayDisciplineEvaluation {
  const schedule = resolveDaySchedule(dateKey, input);
  const logsForDate = input.dailyLogs.filter((l) => l.dateKey === dateKey);
  const completedExerciseIds = getUniqueCompletedExerciseIds(logsForDate);
  const hasCompletedSession = (input.workoutSessions ?? []).some(
    (s) => s.dateKey === dateKey && s.status === 'completed'
  );

  const isFuture = compareDateKeys(dateKey, todayKey) > 0;
  const isToday = dateKey === todayKey;
  const isBeforeTracking =
    Boolean(trackingStartDate) &&
    compareDateKeys(dateKey, trackingStartDate!) < 0 &&
    !hasCompletedSession &&
    completedExerciseIds.length === 0 &&
    schedule.source !== 'override';

  if (isBeforeTracking) {
    return {
      dateKey,
      status: null,
      isScheduled: schedule.isScheduled,
      isRestDay: schedule.isRestDay,
      splitId: schedule.splitId,
      splitName: schedule.splitName,
      note: schedule.note,
      expectedExerciseCount: schedule.expectedExerciseIds.length,
      completedExerciseCount: 0,
      completedExerciseIds: [],
      hasCompletedSession: false,
    };
  }

  if (!schedule.isScheduled) {
    if (!isFuture && (hasCompletedSession || completedExerciseIds.length > 0)) {
      return {
        dateKey,
        status: DisciplineStatus.DISCIPLINED_WORKOUT,
        isScheduled: false,
        isRestDay: false,
        splitId: schedule.splitId,
        splitName: schedule.splitName ?? 'Latihan Tambahan',
        note: schedule.note,
        expectedExerciseCount: completedExerciseIds.length,
        completedExerciseCount: completedExerciseIds.length,
        completedExerciseIds,
        hasCompletedSession,
      };
    }
    return {
      dateKey,
      status: isFuture ? DisciplineStatus.FUTURE : null,
      isScheduled: false,
      isRestDay: false,
      splitId: null,
      splitName: null,
      note: schedule.note,
      expectedExerciseCount: 0,
      completedExerciseCount: 0,
      completedExerciseIds,
      hasCompletedSession,
    };
  }

  if (isFuture) {
    return {
      dateKey,
      status: DisciplineStatus.FUTURE,
      isScheduled: true,
      isRestDay: schedule.isRestDay,
      splitId: schedule.splitId,
      splitName: schedule.splitName,
      note: schedule.note,
      expectedExerciseCount: schedule.expectedExerciseIds.length,
      completedExerciseCount: 0,
      completedExerciseIds: [],
      hasCompletedSession: false,
    };
  }

  if (schedule.isRestDay) {
    return {
      dateKey,
      status: DisciplineStatus.DISCIPLINED_REST,
      isScheduled: true,
      isRestDay: true,
      splitId: null,
      splitName: 'Hari Istirahat',
      note: schedule.note,
      expectedExerciseCount: 0,
      completedExerciseCount: completedExerciseIds.length,
      completedExerciseIds,
      hasCompletedSession,
    };
  }

  const expectedIds = schedule.expectedExerciseIds;
  const completedCount =
    expectedIds.length > 0
      ? expectedIds.filter((id) => completedExerciseIds.includes(id)).length
      : completedExerciseIds.length;

  const isWorkoutDone =
    hasCompletedSession ||
    (expectedIds.length > 0
      ? completedCount >= expectedIds.length
      : completedExerciseIds.length > 0);

  let status: DisciplineStatus;
  if (isWorkoutDone) {
    status = DisciplineStatus.DISCIPLINED_WORKOUT;
  } else if (isToday) {
    status = DisciplineStatus.PENDING;
  } else {
    status = DisciplineStatus.MISSED;
  }

  return {
    dateKey,
    status,
    isScheduled: true,
    isRestDay: false,
    splitId: schedule.splitId,
    splitName: schedule.splitName,
    note: schedule.note,
    expectedExerciseCount: expectedIds.length,
    completedExerciseCount: completedCount,
    completedExerciseIds,
    hasCompletedSession,
  };
}

export function calculateDisciplineSummary(
  startKey: string,
  endKey: string,
  todayKey: string,
  input: DisciplineCalculatorInput,
  trackingStartDate?: string
): DisciplineSummary {
  const countRest = input.countRestDaysInDiscipline ?? true;
  const effectiveStart =
    trackingStartDate && compareDateKeys(trackingStartDate, startKey) > 0
      ? trackingStartDate
      : startKey;
  const keys = getDateKeysBetween(effectiveStart, endKey);

  let disciplinedWorkouts = 0;
  let disciplinedRestDays = 0;
  let missedDays = 0;
  let pendingDays = 0;

  for (const key of keys) {
    const ev = evaluateDayDiscipline(key, todayKey, input);
    if (ev.status === DisciplineStatus.DISCIPLINED_WORKOUT) {
      disciplinedWorkouts += 1;
    } else if (ev.status === DisciplineStatus.DISCIPLINED_REST) {
      disciplinedRestDays += 1;
    } else if (ev.status === DisciplineStatus.MISSED) {
      missedDays += 1;
    } else if (ev.status === DisciplineStatus.PENDING) {
      pendingDays += 1;
    }
  }

  const positive = countRest
    ? disciplinedWorkouts + disciplinedRestDays
    : disciplinedWorkouts;
  const totalEvaluatedDays = positive + missedDays;
  const percentage =
    totalEvaluatedDays === 0
      ? 0
      : Math.round((positive / totalEvaluatedDays) * 100);

  return {
    percentage,
    disciplinedWorkouts,
    disciplinedRestDays,
    missedDays,
    pendingDays,
    totalEvaluatedDays,
  };
}

export function calculateStreaks(
  trackingStartDate: string,
  todayKey: string,
  input: DisciplineCalculatorInput
): StreakResult {
  const countRest = input.countRestDaysInDiscipline ?? true;
  const effectiveStart =
    compareDateKeys(trackingStartDate, todayKey) > 0 ? todayKey : trackingStartDate;

  const allKeys = getDateKeysBetween(effectiveStart, todayKey);
  let longestStreak = 0;
  let running = 0;

  for (const key of allKeys) {
    const ev = evaluateDayDiscipline(key, todayKey, input);
    if (ev.status === DisciplineStatus.DISCIPLINED_WORKOUT) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else if (ev.status === DisciplineStatus.DISCIPLINED_REST) {
      if (countRest) {
        running += 1;
        if (running > longestStreak) longestStreak = running;
      }
    } else if (ev.status === DisciplineStatus.MISSED) {
      running = 0;
    }
  }

  let currentStreak = 0;
  let cursor = todayKey;
  while (compareDateKeys(cursor, effectiveStart) >= 0) {
    const ev = evaluateDayDiscipline(cursor, todayKey, input);
    if (ev.status === DisciplineStatus.DISCIPLINED_WORKOUT) {
      currentStreak += 1;
    } else if (ev.status === DisciplineStatus.DISCIPLINED_REST) {
      if (countRest) {
        currentStreak += 1;
      }
    } else if (ev.status === DisciplineStatus.PENDING && cursor === todayKey) {
      // Today is still pending
    } else if (ev.status === DisciplineStatus.MISSED) {
      break;
    }
    cursor = addDaysToKey(cursor, -1);
  }

  return {
    currentStreak,
    longestStreak: Math.max(longestStreak, currentStreak),
  };
}
