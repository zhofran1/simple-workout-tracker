import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDisciplineSummary,
  calculateStreaks,
  calculateWeeklyDisciplineTrend,
  evaluateDayDiscipline,
  getUniqueCompletedExerciseIds,
  resolveDaySchedule,
  type DisciplineCalculatorInput,
} from './discipline';
import {
  DisciplineStatus,
  type DailyExerciseLog,
  type ExerciseItem,
  type WeeklyDayRule,
  type WorkoutSession,
  type WorkoutSplit,
} from './types';

const NOW = '2026-11-21T05:00:00.000Z';

const baseSplits: WorkoutSplit[] = [
  { id: 's_push', name: 'Push', color: 'emerald', description: '', sortOrder: 0, createdAt: NOW, updatedAt: NOW },
  { id: 's_pull', name: 'Pull', color: 'sky', description: '', sortOrder: 1, createdAt: NOW, updatedAt: NOW },
];

const baseExercises: ExerciseItem[] = [
  {
    id: 'ex1',
    splitId: 's_push',
    name: 'Bench Press',
    targetSets: 3,
    targetReps: '10',
    weightKg: 40,
    loadType: 'external',
    variations: [],
    activeVariationId: null,
    notes: '',
    sortOrder: 0,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'ex2',
    splitId: 's_push',
    name: 'OHP',
    targetSets: 3,
    targetReps: '10',
    weightKg: 25,
    loadType: 'external',
    variations: [],
    activeVariationId: null,
    notes: '',
    sortOrder: 1,
    createdAt: NOW,
    updatedAt: NOW,
  },
];

// 2026-11-16 = Mon (1) Push, Tue (2) Rest, Wed (3) Push, Thu (4) Unscheduled, Fri (5) Push, Sat (6) Push
const baseRules: WeeklyDayRule[] = [
  { dayOfWeek: 1, splitId: 's_push', isRestDay: false, updatedAt: NOW },
  { dayOfWeek: 2, splitId: null, isRestDay: true, updatedAt: NOW },
  { dayOfWeek: 3, splitId: 's_push', isRestDay: false, updatedAt: NOW },
  // dayOfWeek 4 intentionally unscheduled
  { dayOfWeek: 5, splitId: 's_push', isRestDay: false, updatedAt: NOW },
  { dayOfWeek: 6, splitId: 's_push', isRestDay: false, updatedAt: NOW },
  { dayOfWeek: 7, splitId: null, isRestDay: true, updatedAt: NOW },
];

function makeLog(dateKey: string, exerciseId: string, idSuffix = ''): DailyExerciseLog {
  return {
    id: `log_${dateKey}_${exerciseId}${idSuffix}`,
    dateKey,
    exerciseId,
    splitId: 's_push',
    variationName: null,
    completed: true,
    completedAt: NOW,
    notes: '',
  };
}

test('completed exercises are deduplicated so duplicate logs count only once', () => {
  const unique = getUniqueCompletedExerciseIds([
    makeLog('2026-11-16', 'ex1', '_a'),
    makeLog('2026-11-16', 'ex1', '_b'),
  ]);
  assert.deepEqual(unique, ['ex1']);

  const input: DisciplineCalculatorInput = {
    splits: baseSplits,
    exercises: baseExercises,
    weeklyRules: baseRules,
    dateOverrides: [],
    dailyLogs: [makeLog('2026-11-16', 'ex1', '_a'), makeLog('2026-11-16', 'ex1', '_b')],
  };

  // ex2 is NOT done, so 2026-11-16 should NOT be counted as DISCIPLINED_WORKOUT
  const evalPast = evaluateDayDiscipline('2026-11-16', '2026-11-21', input);
  assert.equal(evalPast.completedExerciseCount, 1);
  assert.equal(evalPast.status, DisciplineStatus.MISSED);
});

test('future dates never count as missed and unscheduled days never count as missed', () => {
  const input: DisciplineCalculatorInput = {
    splits: baseSplits,
    exercises: baseExercises,
    weeklyRules: baseRules,
    dateOverrides: [],
    dailyLogs: [],
  };

  const futureDay = evaluateDayDiscipline('2026-11-25', '2026-11-21', input);
  assert.equal(futureDay.status, DisciplineStatus.FUTURE);

  // Thursday 2026-11-19 is unscheduled
  const unscheduledDay = evaluateDayDiscipline('2026-11-19', '2026-11-21', input);
  assert.equal(unscheduledDay.isScheduled, false);
  assert.equal(unscheduledDay.status, null);

  // Today 2026-11-21 is scheduled Push with 0 logs -> PENDING
  const todayPending = evaluateDayDiscipline('2026-11-21', '2026-11-21', input);
  assert.equal(todayPending.status, DisciplineStatus.PENDING);
});

test('date overrides and historical sessions preserve past schedule when rules change', () => {
  const input: DisciplineCalculatorInput = {
    splits: baseSplits,
    exercises: baseExercises,
    weeklyRules: baseRules,
    dateOverrides: [
      {
        dateKey: '2026-11-18',
        splitId: null,
        isRestDay: true,
        note: 'Recovery day',
        updatedAt: NOW,
      },
    ],
    dailyLogs: [],
  };

  const resolved = resolveDaySchedule('2026-11-18', input);
  assert.equal(resolved.isRestDay, true);
  assert.equal(resolved.source, 'override');

  const evaluated = evaluateDayDiscipline('2026-11-18', '2026-11-21', input);
  assert.equal(evaluated.status, DisciplineStatus.DISCIPLINED_REST);
});

test('streaks and discipline percentages handle rest days and pending today consistently', () => {
  const logs: DailyExerciseLog[] = [
    makeLog('2026-11-16', 'ex1'),
    makeLog('2026-11-16', 'ex2'),
    makeLog('2026-11-18', 'ex1'),
    makeLog('2026-11-18', 'ex2'),
    makeLog('2026-11-20', 'ex1'),
    makeLog('2026-11-20', 'ex2'),
  ];

  const inputWithRest: DisciplineCalculatorInput = {
    splits: baseSplits,
    exercises: baseExercises,
    weeklyRules: baseRules,
    dateOverrides: [],
    dailyLogs: logs,
    countRestDaysInDiscipline: true,
  };

  const streaksWithRest = calculateStreaks('2026-11-16', '2026-11-21', inputWithRest);
  assert.equal(streaksWithRest.currentStreak, 4);
  assert.equal(streaksWithRest.longestStreak, 4);

  const summaryWithRest = calculateDisciplineSummary(
    '2026-11-16',
    '2026-11-22',
    '2026-11-21',
    inputWithRest
  );
  assert.equal(summaryWithRest.disciplinedWorkouts, 3);
  assert.equal(summaryWithRest.disciplinedRestDays, 1);
  assert.equal(summaryWithRest.missedDays, 0);
  assert.equal(summaryWithRest.pendingDays, 1);
  assert.equal(summaryWithRest.percentage, 100);

  const inputWithoutRest: DisciplineCalculatorInput = {
    ...inputWithRest,
    countRestDaysInDiscipline: false,
  };
  const streaksNoRest = calculateStreaks('2026-11-16', '2026-11-21', inputWithoutRest);
  assert.equal(streaksNoRest.currentStreak, 3);

  const firstDaySummary = calculateDisciplineSummary(
    '2026-11-16',
    '2026-11-22',
    '2026-11-21',
    {
      splits: baseSplits,
      exercises: baseExercises,
      weeklyRules: baseRules,
      dateOverrides: [],
      dailyLogs: [],
    },
    '2026-11-21'
  );
  assert.equal(firstDaySummary.missedDays, 0);
  assert.equal(firstDaySummary.pendingDays, 1);
  assert.equal(firstDaySummary.totalEvaluatedDays, 0);
});

test('scheduled rest days are automatically valid without logs, preserve streak, and unscheduled days are not treated as rest days', () => {
  // Mon 16: workout done, Tue 17: scheduled rest (0 logs), Wed 18: workout done, Thu 19: unscheduled (0 logs)
  const logs: DailyExerciseLog[] = [
    makeLog('2026-11-16', 'ex1'),
    makeLog('2026-11-16', 'ex2'),
    makeLog('2026-11-18', 'ex1'),
    makeLog('2026-11-18', 'ex2'),
  ];
  const input: DisciplineCalculatorInput = {
    splits: baseSplits,
    exercises: baseExercises,
    weeklyRules: baseRules,
    dateOverrides: [],
    dailyLogs: logs,
    countRestDaysInDiscipline: true,
  };

  const tuesdayRest = evaluateDayDiscipline('2026-11-17', '2026-11-19', input);
  assert.equal(tuesdayRest.isRestDay, true);
  assert.equal(tuesdayRest.status, DisciplineStatus.DISCIPLINED_REST);
  assert.equal(tuesdayRest.completedExerciseCount, 0);

  const thursdayUnscheduled = evaluateDayDiscipline('2026-11-19', '2026-11-19', input);
  assert.equal(thursdayUnscheduled.isRestDay, false);
  assert.equal(thursdayUnscheduled.status, null);

  const streaks = calculateStreaks('2026-11-16', '2026-11-19', input);
  assert.equal(streaks.currentStreak, 3);

  const summary = calculateDisciplineSummary('2026-11-16', '2026-11-19', '2026-11-19', input);
  assert.equal(summary.disciplinedWorkouts, 2);
  assert.equal(summary.disciplinedRestDays, 1);
  assert.equal(summary.percentage, 100);
});

test('weekly discipline trend uses completed sessions, excludes future sessions, and keeps weeks before tracking empty', () => {
  const input: DisciplineCalculatorInput = {
    splits: [],
    exercises: [],
    weeklyRules: [],
    dateOverrides: [],
    dailyLogs: [],
  };
  const session = (id: string, dateKey: string, totalVolumeKg: number): WorkoutSession => ({
    id,
    dateKey,
    splitId: null,
    splitNameSnapshot: 'Latihan',
    startedAt: `${dateKey}T08:00:00.000Z`,
    completedAt: `${dateKey}T08:30:00.000Z`,
    durationSeconds: 1800,
    totalVolumeKg,
    notes: '',
    status: 'completed',
  });

  const trend = calculateWeeklyDisciplineTrend(
    '2026-12-14',
    '2026-12-14',
    input,
    [session('today', '2026-12-14', 600), session('future', '2026-12-15', 200)]
  );
  assert.equal(trend.length, 12);
  assert.equal(trend[0]?.disciplinePercent, null);
  assert.equal(trend[11]?.weekStart, '2026-12-14');
  assert.equal(trend[11]?.disciplinePercent, 100);
  assert.equal(trend[11]?.completedSessions, 1);
  assert.equal(trend[11]?.streak, 1);
  assert.equal(trend[11]?.volumeKg, 600);
});
