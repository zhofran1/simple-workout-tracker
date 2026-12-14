export enum DisciplineStatus {
  DISCIPLINED_WORKOUT = 'DISCIPLINED_WORKOUT',
  DISCIPLINED_REST = 'DISCIPLINED_REST',
  PENDING = 'PENDING',
  MISSED = 'MISSED',
  FUTURE = 'FUTURE',
}

export type DayOfWeek = 1 | 2 | 3 | 4 | 5 | 6 | 7; // 1 = Senin, 7 = Minggu

export type ThemeMode = 'system' | 'light' | 'dark';
export type Gender = 'female' | 'male' | 'non_binary' | 'prefer_not_to_say';
export type ExerciseLoadType = 'external' | 'bodyweight';

export type SplitColor =
  | 'emerald'
  | 'sky'
  | 'amber'
  | 'violet'
  | 'rose'
  | 'slate';

export type NavSection = 'program' | 'calendar' | 'progress' | 'settings';

export interface WorkoutSplit {
  id: string;
  name: string;
  color: SplitColor;
  description: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ExerciseVariation {
  id: string;
  name: string;
  notes?: string;
}

export interface ExerciseItem {
  id: string;
  splitId: string;
  name: string;
  targetSets: number;
  targetReps: string;
  weightKg: number;
  loadType: ExerciseLoadType;
  variations: ExerciseVariation[];
  activeVariationId: string | null;
  notes: string;
  sortOrder: number;
  isArchived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WeeklyDayRule {
  dayOfWeek: DayOfWeek;
  splitId: string | null;
  isRestDay: boolean;
  updatedAt: string;
}

export interface DateScheduleOverride {
  dateKey: string;
  splitId: string | null;
  isRestDay: boolean;
  note: string;
  splitNameSnapshot?: string;
  expectedExerciseIdsSnapshot?: string[];
  updatedAt: string;
}

export interface DailyExerciseLog {
  id: string;
  dateKey: string;
  exerciseId: string;
  splitId: string;
  variationName: string | null;
  completed: boolean;
  completedAt: string | null;
  notes: string;
}

export interface WorkoutSession {
  id: string;
  dateKey: string;
  splitId: string | null;
  splitNameSnapshot: string;
  startedAt: string;
  completedAt: string | null;
  durationSeconds: number;
  totalVolumeKg: number;
  bodyWeightKgSnapshot?: number | null;
  notes: string;
  rating?: number | null;
  status: 'in_progress' | 'completed';
}

export interface WorkoutSessionExercise {
  id: string;
  sessionId: string;
  exerciseId: string;
  exerciseNameSnapshot: string;
  loadTypeSnapshot?: ExerciseLoadType;
  additionalWeightKgSnapshot?: number;
  variationNameSnapshot: string | null;
  targetSets: number;
  targetReps: string;
  sortOrder: number;
  notes: string;
}

export interface WorkoutSet {
  id: string;
  sessionExerciseId: string;
  sessionId: string;
  setNumber: number;
  reps: number;
  weightKg: number;
  completed: boolean;
  restSeconds: number;
  completedAt: string | null;
}

export interface UserProfileGoal {
  id: string; // singleton 'default'
  displayName: string;
  gender: Gender | null;
  age: number | null;
  currentWeightKg: number | null;
  currentHeightCm: number | null;
  targetWeightKg: number | null;
  targetHeightCm: number | null;
  targetDurationWeeks: number | null;
  trackingStartDate: string; // YYYY-MM-DD
  updatedAt: string;
}

export interface BodyMetricEntry {
  id: string;
  dateKey: string;
  weightKg: number;
  heightCm: number | null;
  bodyFatPercent: number | null;
  waistCm: number | null;
  chestCm: number | null;
  armCm: number | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  id: string; // singleton 'default'
  theme: 'dark' | 'light';
  countRestDaysInDiscipline: boolean;
  defaultRestTimerSeconds: number;
  backupReminderIntervalDays: number;
  lastBackupAt: string | null;
  updatedAt: string;
}

export interface DatabaseMetadata {
  id: string; // singleton 'meta'
  schemaVersion: number;
  appVersion: string;
  seededAt: string;
  lastMigratedAt: string;
}

export interface ResolvedDaySchedule {
  dateKey: string;
  source: 'override' | 'session' | 'weekly' | 'unscheduled';
  isScheduled: boolean;
  isRestDay: boolean;
  splitId: string | null;
  splitName: string | null;
  note: string;
  expectedExerciseIds: string[];
}

export interface DayDisciplineEvaluation {
  dateKey: string;
  status: DisciplineStatus | null;
  isScheduled: boolean;
  isRestDay: boolean;
  splitId: string | null;
  splitName: string | null;
  note: string;
  expectedExerciseCount: number;
  completedExerciseCount: number;
  completedExerciseIds: string[];
  hasCompletedSession: boolean;
}

export interface DisciplineSummary {
  percentage: number;
  disciplinedWorkouts: number;
  disciplinedRestDays: number;
  missedDays: number;
  pendingDays: number;
  totalEvaluatedDays: number;
}

export interface StreakResult {
  currentStreak: number;
  longestStreak: number;
}

export interface BmiResult {
  bmi: number;
  category: string;
  isAdultClassificationApplied: boolean;
  note: string;
}

export interface BackupPayload {
  format: 'latihanku-backup';
  backupVersion: number;
  schemaVersion: number;
  exportedAt: string;
  data: {
    workoutSplits: WorkoutSplit[];
    exerciseItems: ExerciseItem[];
    weeklyDayRules: WeeklyDayRule[];
    dateScheduleOverrides: DateScheduleOverride[];
    dailyExerciseLogs: DailyExerciseLog[];
    workoutSessions: WorkoutSession[];
    workoutSessionExercises: WorkoutSessionExercise[];
    workoutSets: WorkoutSet[];
    userProfileGoal: UserProfileGoal[];
    bodyMetricEntries: BodyMetricEntry[];
    appSettings: AppSettings[];
  };
}
