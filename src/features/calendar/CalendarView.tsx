import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Moon,
  Plus,
  Play,
  RotateCcw,
  Star,
  Timer,
  Trash2,
  XCircle,
} from 'lucide-react';
import { programRepository } from '../../data/repository/programRepository';
import { workoutRepository } from '../../data/repository/workoutRepository';
import {
  formatDateKeyDisplay,
  getMonthRangeKeys,
  getWeekRangeKeys,
  parseDateKey,
  toDateKey,
} from '../../core/dateKey';
import {
  calculateSessionVolume,
  formatDurationHuman,
  formatDurationSeconds,
} from '../../core/calculators';
import {
  calculateDisciplineSummary,
  calculateWeeklyDisciplineTrend,
  evaluateDayDiscipline,
  type DisciplineCalculatorInput,
} from '../../core/discipline';
import { cn, formatVolume } from '../../core/utils';
import { playUiSound } from '../../core/sounds';
import {
  DisciplineStatus,
  type AppSettings,
  type DateScheduleOverride,
  type ExerciseItem,
  type StreakResult,
  type WorkoutSession,
  type WorkoutSessionExercise,
  type WorkoutSet,
  type WorkoutSplit,
} from '../../core/types';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  FieldLabel,
  Input,
  Panel,
  Select,
  Textarea,
} from '../../components/ui/Primitives';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface CalendarViewProps {
  todayKey: string;
  trackingStartDate: string;
  calcInput: DisciplineCalculatorInput;
  streaks: StreakResult;
  splits: WorkoutSplit[];
  exercises: ExerciseItem[];
  dateOverrides: DateScheduleOverride[];
  sessions: WorkoutSession[];
  sessionExercises: WorkoutSessionExercise[];
  sets: WorkoutSet[];
  settings: AppSettings | null;
}

const WEEKDAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const RATING_LABELS: Record<number, string> = {
  1: 'Kurang',
  2: 'Cukup',
  3: 'Baik',
  4: 'Sangat Baik',
  5: 'Maksimal',
};
const DISCIPLINE_TREND_METRICS = [
  { key: 'disciplinePercent', label: 'Disiplin', unit: '%', color: 'var(--app-primary)' },
  { key: 'completedSessions', label: 'Sesi selesai', unit: 'sesi', color: 'var(--app-trend-sessions)' },
  { key: 'streak', label: 'Streak', unit: 'hari', color: 'var(--app-trend-streak)' },
  { key: 'volumeKg', label: 'Volume', unit: 'kg', color: 'var(--app-trend-volume)' },
] as const;
type DisciplineTrendMetric = (typeof DISCIPLINE_TREND_METRICS)[number]['key'];

const RatingPicker: React.FC<{
  value: number | null | undefined;
  onChange: (rating: number | null) => void;
  size?: 'sm' | 'md';
}> = ({ value, onChange, size = 'sm' }) => {
  const current = value ?? 0;
  return (
    <div className="inline-flex flex-wrap items-center gap-0.5 sm:gap-1" role="group" aria-label="Rating latihan">
      {[1, 2, 3, 4, 5].map((star) => {
        const active = star <= current;
        return (
          <button
            key={star}
            type="button"
            onClick={() => onChange(current === star ? null : star)}
            aria-label={`Beri rating ${star} dari 5`}
            aria-pressed={active}
            className={cn(
              'flex items-center justify-center rounded-md transition-transform duration-100 hover:scale-[1.02] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 cursor-pointer',
              size === 'md'
                ? 'min-h-[44px] min-w-[44px]'
                : 'min-h-[44px] min-w-[40px] sm:min-h-[32px] sm:min-w-[32px]',
              active
                ? 'text-amber-500 hover:text-amber-400'
                : 'text-zinc-300 dark:text-zinc-600 hover:text-amber-400'
            )}
          >
            <Star className={cn(size === 'md' ? 'w-5 h-5' : 'w-4 h-4', active && 'fill-current')} />
          </button>
        );
      })}
      {current > 0 && (
        <span className="ml-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 font-mono tabular-nums">
          {current}/5 · {RATING_LABELS[current]}
        </span>
      )}
    </div>
  );
};

export const CalendarView: React.FC<CalendarViewProps> = ({
  todayKey,
  trackingStartDate,
  calcInput,
  streaks,
  splits,
  exercises,
  dateOverrides,
  sessions,
  sessionExercises,
  sets,
  settings,
}) => {
  const [viewMode, setViewMode] = useState<'monthly' | 'weekly'>('monthly');
  const [cursorDate, setCursorDate] = useState<Date>(() => parseDateKey(todayKey));
  const [selectedKey, setSelectedKey] = useState<string>(todayKey);

  // Override editor state
  const [editingOverride, setEditingOverride] = useState(false);
  const [overrideMode, setOverrideMode] = useState<'split' | 'rest' | 'unscheduled'>('split');
  const [overrideSplitId, setOverrideSplitId] = useState<string>('');
  const [overrideNote, setOverrideNote] = useState<string>('');
  const [savingOverride, setSavingOverride] = useState(false);

  // Active session state
  const activeSession = sessions.find((s) => s.status === 'in_progress') ?? null;
  const completedSessions = useMemo(
    () => sessions.filter((s) => s.status === 'completed'),
    [sessions]
  );

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [sessionNotes, setSessionNotes] = useState('');
  const [sessionRating, setSessionRating] = useState<number | null>(null);
  const defaultRest = settings?.defaultRestTimerSeconds ?? 90;
  const [restRemaining, setRestRemaining] = useState(0);
  const [restRunning, setRestRunning] = useState(false);
  const restFinishedSoundPlayed = useRef(false);
  const [extraExerciseId, setExtraExerciseId] = useState('');
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);

  // Session history & edit state
  const [isHistoryCollapsed, setIsHistoryCollapsed] = useState(true);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [sessionToDelete, setSessionToDelete] = useState<WorkoutSession | null>(null);
  const [disciplineDetailsOpen, setDisciplineDetailsOpen] = useState(false);
  const [trendMetric, setTrendMetric] = useState<DisciplineTrendMetric>('disciplinePercent');
  const [resumingSessionId, setResumingSessionId] = useState<string | null>(null);
  const [resumeError, setResumeError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeSession) {
      setElapsedSeconds(0);
      setSessionRating(null);
      return;
    }
    setSessionNotes(activeSession.notes ?? '');
    setSessionRating(activeSession.rating ?? null);
    const updateElapsed = () => {
      const startMs = new Date(activeSession.startedAt).getTime();
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    updateElapsed();
    const timer = window.setInterval(updateElapsed, 1000);
    return () => window.clearInterval(timer);
  }, [activeSession]);

  useEffect(() => {
    if (!restRunning) return;
    if (restRemaining <= 0) {
      setRestRunning(false);
      if (!restFinishedSoundPlayed.current) {
        restFinishedSoundPlayed.current = true;
        playUiSound('timer-end');
      }
      return;
    }

    const timer = window.setTimeout(() => {
      setRestRemaining((previous) => Math.max(0, previous - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [restRunning, restRemaining]);

  const splitMap = useMemo(() => new Map(splits.map((s) => [s.id, s])), [splits]);

  const calendarDays = useMemo(() => {
    if (viewMode === 'monthly') {
      const mStart = startOfMonth(cursorDate);
      const mEnd = endOfMonth(cursorDate);
      const gridStart = startOfWeek(mStart, { weekStartsOn: 1 });
      const gridEnd = endOfWeek(mEnd, { weekStartsOn: 1 });
      const days: Array<{ key: string; inCurrentMonth: boolean }> = [];
      let cur = gridStart;
      while (cur <= gridEnd) {
        days.push({
          key: toDateKey(cur),
          inCurrentMonth: cur.getMonth() === cursorDate.getMonth(),
        });
        cur = addDays(cur, 1);
      }
      return days;
    }

    const wStart = startOfWeek(cursorDate, { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(wStart, i);
      return { key: toDateKey(d), inCurrentMonth: true };
    });
  }, [cursorDate, viewMode]);

  const weekSummary = useMemo(() => {
    const r = getWeekRangeKeys(selectedKey);
    return calculateDisciplineSummary(r.start, r.end, todayKey, calcInput, trackingStartDate);
  }, [selectedKey, todayKey, calcInput, trackingStartDate]);

  const monthSummary = useMemo(() => {
    const r = getMonthRangeKeys(cursorDate.getFullYear(), cursorDate.getMonth() + 1);
    return calculateDisciplineSummary(r.start, r.end, todayKey, calcInput, trackingStartDate);
  }, [cursorDate, todayKey, calcInput, trackingStartDate]);

  const weeklyTrendData = useMemo(() => {
    return calculateWeeklyDisciplineTrend(
      todayKey,
      trackingStartDate,
      calcInput,
      completedSessions
    ).map((point) => ({
      ...point,
      week: formatDateKeyDisplay(point.weekStart, 'd MMM'),
    }));
  }, [todayKey, trackingStartDate, calcInput, completedSessions]);

  const selectedTrend = DISCIPLINE_TREND_METRICS.find((metric) => metric.key === trendMetric)!;
  const hasTrendData = weeklyTrendData.some((point) => {
    if (trendMetric === 'disciplinePercent') return point.disciplinePercent !== null;
    if (trendMetric === 'completedSessions') return point.completedSessions > 0;
    if (trendMetric === 'streak') {
      return point.streak !== null && (point.disciplinePercent !== null || point.completedSessions > 0);
    }
    return point.completedSessions > 0;
  });

  const selectedEval = useMemo(
    () => evaluateDayDiscipline(selectedKey, todayKey, calcInput, trackingStartDate),
    [selectedKey, todayKey, calcInput, trackingStartDate]
  );

  const selectedOverride = useMemo(
    () => dateOverrides.find((o) => o.dateKey === selectedKey),
    [dateOverrides, selectedKey]
  );

  const dayExercises = useMemo(() => {
    if (!selectedEval.splitId) return [];
    return exercises
      .filter((e) => e.splitId === selectedEval.splitId && !e.isArchived)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [exercises, selectedEval.splitId]);

  const selectedDateSessions = useMemo(
    () => completedSessions.filter((s) => s.dateKey === selectedKey),
    [completedSessions, selectedKey]
  );

  const activeSessionExercises = useMemo(() => {
    if (!activeSession) return [];
    return sessionExercises
      .filter((se) => se.sessionId === activeSession.id)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [activeSession, sessionExercises]);

  const activeSessionSets = useMemo(() => {
    if (!activeSession) return [];
    return sets.filter((s) => s.sessionId === activeSession.id);
  }, [activeSession, sets]);

  const liveVolumeKg = useMemo(
    () =>
      calculateSessionVolume(
        activeSessionSets
          .filter((s) => s.completed)
          .map((s) => ({ reps: s.reps, weightKg: s.weightKg, completed: true }))
      ),
    [activeSessionSets]
  );

  const openOverrideEditor = () => {
    if (selectedEval.isRestDay) {
      setOverrideMode('rest');
      setOverrideSplitId(splits[0]?.id ?? '');
    } else if (selectedEval.splitId) {
      setOverrideMode('split');
      setOverrideSplitId(selectedEval.splitId);
    } else {
      setOverrideMode('unscheduled');
      setOverrideSplitId(splits[0]?.id ?? '');
    }
    setOverrideNote(selectedOverride?.note ?? selectedEval.note ?? '');
    setEditingOverride(true);
  };

  const handleSaveOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOverride(true);
    try {
      await programRepository.upsertDateOverride({
        dateKey: selectedKey,
        mode: overrideMode,
        splitId: overrideMode === 'split' ? overrideSplitId || splits[0]?.id || null : null,
        note: overrideNote,
      });
      setEditingOverride(false);
    } finally {
      setSavingOverride(false);
    }
  };

  const handleResetOverride = async () => {
    await programRepository.deleteDateOverride(selectedKey);
    setEditingOverride(false);
  };

  const handleToggleExercise = async (ex: ExerciseItem, currentlyDone: boolean) => {
    const activeVar = ex.variations.find((v) => v.id === ex.activeVariationId);
    await workoutRepository.toggleDailyExerciseCompletion({
      dateKey: selectedKey,
      exerciseId: ex.id,
      splitId: ex.splitId,
      variationName: activeVar?.name ?? null,
      completed: !currentlyDone,
    });
  };

  const handleToggleSetCompleted = async (s: WorkoutSet) => {
    const nextDone = !s.completed;
    await workoutRepository.updateWorkoutSet(s.id, {
      completed: nextDone,
      restSeconds: nextDone ? defaultRest : 0,
    });
    if (nextDone) {
      restFinishedSoundPlayed.current = false;
      setRestRemaining(defaultRest);
      setRestRunning(true);
    }
  };

  const handleFinishSession = async () => {
    if (!activeSession) return;
    await workoutRepository.completeWorkoutSession({
      sessionId: activeSession.id,
      durationSeconds: elapsedSeconds,
      notes: sessionNotes,
      rating: sessionRating,
    });
    playUiSound('session-end');
    setRestRunning(false);
    setRestRemaining(0);
    setSessionRating(null);
  };

  const handleResumeSession = async (session: WorkoutSession) => {
    setResumeError(null);
    setResumingSessionId(session.id);
    try {
      await workoutRepository.resumeWorkoutSession(session.id);
    } catch (error) {
      setResumeError(
        error instanceof Error ? error.message : 'Sesi latihan tidak dapat dilanjutkan.'
      );
    } finally {
      setResumingSessionId(null);
    }
  };

  const navigatePeriod = (dir: -1 | 1) => {
    setCursorDate((prev) =>
      viewMode === 'monthly' ? addMonths(prev, dir) : addDays(prev, dir * 7)
    );
  };

  const renderStatusLabel = (status: DisciplineStatus | null) => {
    switch (status) {
      case DisciplineStatus.DISCIPLINED_WORKOUT:
        return (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Latihan Selesai
          </span>
        );
      case DisciplineStatus.DISCIPLINED_REST:
        return (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400">
            <Moon className="w-3.5 h-3.5" />
            Hari Istirahat
          </span>
        );
      case DisciplineStatus.PENDING:
        return (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400">
            <Clock className="w-3.5 h-3.5" />
            Menunggu Selesai
          </span>
        );
      case DisciplineStatus.MISSED:
        return (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400">
            <XCircle className="w-3.5 h-3.5" />
            Terlewat
          </span>
        );
      case DisciplineStatus.FUTURE:
        return (
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Terjadwal (Mendatang)
          </span>
        );
      default:
        return <span className="text-xs text-zinc-500 dark:text-zinc-400">Tidak Dijadwalkan</span>;
    }
  };

  // Active Live Workout Session View
  if (activeSession) {
    const availableExtraExercises = exercises.filter((e) => !e.isArchived);

    return (
      <div className="space-y-5">
        <Panel className="p-4 sm:p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                Sesi Berlangsung · {formatDateKeyDisplay(activeSession.dateKey, 'EEE, d MMM yyyy')}
              </p>
              <h2 className="mt-1 text-xl font-bold text-zinc-900 dark:text-zinc-50">
                {activeSession.splitNameSnapshot}
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-6">
              <div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Durasi</p>
                <p className="text-base sm:text-lg font-bold font-mono tabular-nums">
                  {formatDurationSeconds(elapsedSeconds)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Volume</p>
                <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatVolume(liveVolumeKg)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Timer Istirahat</p>
                <p
                  className={cn(
                    'text-base sm:text-lg font-bold font-mono tabular-nums',
                    restRemaining > 0
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-zinc-500 dark:text-zinc-400'
                  )}
                >
                  {formatDurationSeconds(restRemaining)}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-zinc-200 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 mr-1">
                <Timer className="w-3.5 h-3.5" /> Istirahat:
              </span>
              {[60, 90, 120].map((sec) => (
                <Button
                  key={sec}
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    restFinishedSoundPlayed.current = false;
                    setRestRemaining(sec);
                    setRestRunning(true);
                  }}
                >
                  {sec}s
                </Button>
              ))}
              {restRemaining > 0 && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRestRemaining((p) => p + 15)}
                  >
                    +15s
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setRestRunning(false);
                      setRestRemaining(0);
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset
                  </Button>
                </>
              )}
            </div>

            <Button
              variant="ghost"
              size="sm"
              className="text-rose-600 dark:text-rose-400"
              onClick={() => setCancelConfirmOpen(true)}
            >
              Batalkan Sesi
            </Button>
          </div>
        </Panel>

        <div className="space-y-4">
          {activeSessionExercises.map((sessEx) => {
            const exSets = activeSessionSets
              .filter((s) => s.sessionExerciseId === sessEx.id)
              .sort((a, b) => a.setNumber - b.setNumber);
            const exVolume = calculateSessionVolume(exSets.filter((s) => s.completed));

            return (
              <motion.div
                key={sessEx.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.12, ease: 'easeOut' }}
              >
                <Panel className="overflow-hidden">
                <div className="px-4 sm:px-5 py-4 border-b border-zinc-200 dark:border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                      {sessEx.exerciseNameSnapshot}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {sessEx.variationNameSnapshot ? `${sessEx.variationNameSnapshot} · ` : ''}
                      Target: {sessEx.targetSets} × {sessEx.targetReps}
                    </p>
                    {sessEx.loadTypeSnapshot === 'bodyweight' && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Bodyweight{' '}
                        {activeSession?.bodyWeightKgSnapshot
                          ? `${activeSession.bodyWeightKgSnapshot} kg`
                          : '(berat badan belum diatur di Profil)'}
                        {sessEx.additionalWeightKgSnapshot
                          ? ` + ${sessEx.additionalWeightKgSnapshot} kg`
                          : ''}
                      </p>
                    )}
                  </div>
                  <p className="text-xs font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                    Volume: {formatVolume(exVolume)}
                  </p>
                </div>

                <div className="p-3 sm:p-5 space-y-2.5">
                  <div className="grid grid-cols-12 gap-1.5 sm:gap-2 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 px-1">
                    <div className="col-span-3 sm:col-span-2">Set</div>
                    <div className="col-span-3 sm:col-span-4">Beban (kg)</div>
                    <div className="col-span-3">Repetisi</div>
                    <div className="col-span-3 text-right">Status</div>
                  </div>

                  {exSets.map((setRow) => (
                    <div
                      key={setRow.id}
                      className={cn(
                        'grid grid-cols-12 gap-1.5 sm:gap-2 items-center rounded-lg p-1.5 transition-colors duration-150',
                        setRow.completed ? 'bg-emerald-500/8' : 'bg-zinc-50 dark:bg-zinc-950'
                      )}
                    >
                      <div className="col-span-3 sm:col-span-2 flex items-center gap-0.5 sm:gap-1 min-w-0">
                        <span className="font-mono text-xs sm:text-sm font-semibold tabular-nums pl-1">
                          #{setRow.setNumber}
                        </span>
                        {exSets.length > 1 && (
                          <button
                            type="button"
                            aria-label={`Hapus set ${setRow.setNumber}`}
                            onClick={() =>
                              workoutRepository.deleteWorkoutSet(setRow.id, sessEx.id)
                            }
                            className="min-h-[40px] min-w-[34px] sm:min-h-[32px] sm:min-w-[32px] flex items-center justify-center rounded-md text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="col-span-3 sm:col-span-4">
                        <Input
                          type="number"
                          step="0.5"
                          min="0"
                          aria-label={`Beban set ${setRow.setNumber} ${sessEx.exerciseNameSnapshot}`}
                          className="h-11 px-1.5 sm:px-3.5 font-mono tabular-nums text-center"
                          value={setRow.weightKg}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            workoutRepository.updateWorkoutSet(setRow.id, { weightKg: val });
                          }}
                        />
                      </div>

                      <div className="col-span-3">
                        <Input
                          type="number"
                          min="0"
                          aria-label={`Repetisi set ${setRow.setNumber} ${sessEx.exerciseNameSnapshot}`}
                          className="h-11 px-1.5 sm:px-3.5 font-mono tabular-nums text-center"
                          value={setRow.reps}
                          onChange={(e) => {
                            const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                            workoutRepository.updateWorkoutSet(setRow.id, { reps: val });
                          }}
                        />
                      </div>

                      <div className="col-span-3 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleToggleSetCompleted(setRow)}
                          aria-label={
                            setRow.completed
                              ? `Batalkan set ${setRow.setNumber}`
                              : `Selesaikan set ${setRow.setNumber}`
                          }
                          className={cn(
                            'h-11 w-full max-w-[96px] rounded-lg flex items-center justify-center gap-1 text-xs font-semibold transition-[color,background-color,transform] duration-100 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer',
                            setRow.completed
                              ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950'
                              : 'border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                          )}
                        >
                          <Check className="w-4 h-4" />
                          <span className="hidden sm:inline">
                            {setRow.completed ? 'Selesai' : 'Tandai'}
                          </span>
                        </button>
                      </div>
                    </div>
                  ))}

                  <div className="pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        workoutRepository.addSetToSessionExercise(activeSession.id, sessEx.id)
                      }
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Set
                    </Button>
                  </div>
                </div>
                </Panel>
              </motion.div>
            );
          })}
        </div>

        {/* Add exercise, Notes, Simple Rating & Complete */}
        <Panel className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1">
              <FieldLabel htmlFor="add-ex-session">Tambah Gerakan ke Sesi</FieldLabel>
              <Select
                id="add-ex-session"
                value={extraExerciseId}
                onChange={(e) => setExtraExerciseId(e.target.value)}
              >
                <option value="">Pilih gerakan dari program...</option>
                {availableExtraExercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name} ({ex.targetSets} × {ex.targetReps})
                  </option>
                ))}
              </Select>
            </div>
            <Button
              variant="outline"
              disabled={!extraExerciseId}
              className="w-full sm:w-auto"
              onClick={async () => {
                const ex = availableExtraExercises.find((e) => e.id === extraExerciseId);
                if (ex) {
                  await workoutRepository.addExerciseToSession(activeSession.id, ex);
                  setExtraExerciseId('');
                }
              }}
            >
              <Plus className="w-4 h-4" />
              Tambahkan
            </Button>
          </div>

          <div>
            <FieldLabel htmlFor="session-notes">Catatan Latihan</FieldLabel>
            <Textarea
              id="session-notes"
              rows={2}
              placeholder="Bagaimana kualitas teknik atau catatan hari ini?"
              value={sessionNotes}
              onChange={(e) => setSessionNotes(e.target.value)}
            />
          </div>

          <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Rating Latihan (Opsional)
              </p>
              <RatingPicker value={sessionRating} onChange={setSessionRating} size="md" />
            </div>

            <Button
              variant="primary"
              size="lg"
              className="w-full sm:w-auto"
              data-sound="none"
              onClick={handleFinishSession}
            >
              <Check className="w-4 h-4" />
              Selesaikan & Simpan Sesi
            </Button>
          </div>
        </Panel>

        <ConfirmDialog
          open={cancelConfirmOpen}
          onClose={() => setCancelConfirmOpen(false)}
          onConfirm={async () => {
            await workoutRepository.deleteWorkoutSession(activeSession.id);
            setCancelConfirmOpen(false);
          }}
          title="Batalkan Sesi Berjalan?"
          message="Seluruh set yang dicatat pada sesi yang belum disimpan ini akan dihapus."
          confirmLabel="Ya, Batalkan Sesi"
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      {resumeError && (
        <p
          role="alert"
          className="rounded-lg border border-rose-500/30 bg-rose-500/5 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
        >
          {resumeError}
        </p>
      )}
      <Panel className="order-2 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Aktivitas
            </h2>
            <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              Ringkasan dari jadwal dan sesi yang tersimpan
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            aria-label={disciplineDetailsOpen ? 'Ringkas aktivitas' : 'Tampilkan detail aktivitas'}
            title={disciplineDetailsOpen ? 'Ringkas aktivitas' : 'Tampilkan detail aktivitas'}
            aria-expanded={disciplineDetailsOpen}
            aria-controls="discipline-trend-details"
            onClick={() => setDisciplineDetailsOpen((open) => !open)}
            className="shrink-0 px-3"
          >
            {disciplineDetailsOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </Button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="min-w-0 rounded-lg border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/70 p-3">
            <p className="text-[11px] leading-tight text-zinc-500 dark:text-zinc-400">Minggu ini</p>
            <p className="mt-1.5 text-base font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
              {weekSummary.totalEvaluatedDays > 0 ? `${weekSummary.percentage}%` : '—'}
            </p>
          </div>
          <div className="min-w-0 rounded-lg border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/70 p-3">
            <p className="text-[11px] leading-tight text-zinc-500 dark:text-zinc-400">Streak aktif</p>
            <p className="mt-1.5 text-base font-semibold font-mono tabular-nums">
              {streaks.currentStreak} hari
            </p>
          </div>
          <div className="min-w-0 rounded-lg border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/70 p-3">
            <p className="text-[11px] leading-tight text-zinc-500 dark:text-zinc-400">Sesi total</p>
            <p className="mt-1.5 text-base font-semibold font-mono tabular-nums">
              {completedSessions.length}
            </p>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {disciplineDetailsOpen && (
            <motion.div
              id="discipline-trend-details"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              className="overflow-hidden"
            >
              <div className="mt-3 border-t border-zinc-200 dark:border-zinc-800/80 pt-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {DISCIPLINE_TREND_METRICS.map((metric) => (
                    <button
                      key={metric.key}
                      type="button"
                      aria-pressed={trendMetric === metric.key}
                      onClick={() => setTrendMetric(metric.key)}
                      className={cn(
                        'min-h-9 rounded-lg border px-2 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500',
                        trendMetric === metric.key
                          ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900'
                      )}
                    >
                      {metric.label}
                    </button>
                  ))}
                </div>

                <p className="mt-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                  Tren {selectedTrend.label.toLowerCase()} per minggu · 12 minggu terakhir
                </p>
                {hasTrendData ? (
                  <div className="mt-2 h-44 sm:h-52" role="img" aria-label={`Grafik ${selectedTrend.label} selama 12 minggu`}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={weeklyTrendData}
                        margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--app-border)" opacity={0.8} />
                        <XAxis
                          dataKey="week"
                          tick={{ fontSize: 10, fill: 'var(--app-text-secondary)' }}
                          minTickGap={18}
                        />
                        <YAxis
                          domain={[0, 'auto']}
                          tick={{ fontSize: 10, fill: 'var(--app-text-secondary)' }}
                          width={42}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'var(--app-surface)',
                            border: '1px solid var(--app-border)',
                            borderRadius: '8px',
                            color: 'var(--app-text)',
                            fontSize: '11px',
                          }}
                          formatter={(value) => [`${value ?? 0} ${selectedTrend.unit}`, selectedTrend.label]}
                        />
                        <Line
                          type="monotone"
                          dataKey={trendMetric}
                          name={selectedTrend.label}
                          stroke={selectedTrend.color}
                          strokeWidth={2.5}
                          dot={{ r: 2.5 }}
                          activeDot={{ r: 4 }}
                          connectNulls={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="mt-3 rounded-lg bg-zinc-50 px-3 py-3 text-xs text-zinc-500 dark:bg-zinc-900/70 dark:text-zinc-400">
                    Belum ada data {selectedTrend.label.toLowerCase()} untuk ditampilkan.
                  </p>
                )}

                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 px-3 py-2">
                    <p className="text-zinc-500 dark:text-zinc-400">Disiplin bulan ini</p>
                    <p className="mt-0.5 font-semibold font-mono tabular-nums">
                      {monthSummary.totalEvaluatedDays > 0 ? `${monthSummary.percentage}%` : '—'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 px-3 py-2">
                    <p className="text-zinc-500 dark:text-zinc-400">Streak terpanjang</p>
                    <p className="mt-0.5 font-semibold font-mono tabular-nums">
                      {streaks.longestStreak} hari
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Panel>

      {/* Activity Calendar + Selected Day Detail */}
      <div className="order-1 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        <Panel className="lg:col-span-7 p-3.5 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 pb-3.5 sm:pb-4 border-b border-zinc-200 dark:border-zinc-800/80">
            <div className="flex items-center justify-between sm:justify-start gap-2">
              <button
                type="button"
                onClick={() => navigatePeriod(-1)}
                aria-label="Periode sebelumnya"
                className="min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 hover:border-zinc-300 dark:hover:bg-zinc-800 dark:hover:border-zinc-700 active:scale-[0.95] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <h2 className="min-w-0 px-1 text-sm sm:text-base font-semibold flex-1 sm:flex-initial sm:min-w-[150px] text-center break-words leading-tight">
                {format(cursorDate, viewMode === 'monthly' ? 'MMMM yyyy' : "'Minggu' w · MMM yyyy", {
                  locale: idLocale,
                })}
              </h2>
              <button
                type="button"
                onClick={() => navigatePeriod(1)}
                aria-label="Periode berikutnya"
                className="min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 hover:border-zinc-300 dark:hover:bg-zinc-800 dark:hover:border-zinc-700 active:scale-[0.95] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1 sm:flex-initial"
                onClick={() => {
                  setCursorDate(parseDateKey(todayKey));
                  setSelectedKey(todayKey);
                  setEditingOverride(false);
                }}
              >
                Hari Ini
              </Button>
              <div className="flex flex-1 sm:flex-initial items-center p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setViewMode('monthly')}
                  className={cn(
                    'relative flex-1 sm:flex-initial min-h-[36px] sm:min-h-0 px-2.5 py-1.5 sm:py-1 text-xs font-medium rounded-md transition-colors duration-150 cursor-pointer',
                    viewMode === 'monthly'
                      ? 'text-zinc-900 dark:text-zinc-100'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                  )}
                >
                  {viewMode === 'monthly' && (
                    <motion.span
                      layoutId="calendar-view-mode"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-md bg-white dark:bg-zinc-800 shadow-sm"
                    />
                  )}
                  <span className="relative z-10">Bulanan</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('weekly')}
                  className={cn(
                    'relative flex-1 sm:flex-initial min-h-[36px] sm:min-h-0 px-2.5 py-1.5 sm:py-1 text-xs font-medium rounded-md transition-colors duration-150 cursor-pointer',
                    viewMode === 'weekly'
                      ? 'text-zinc-900 dark:text-zinc-100'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                  )}
                >
                  {viewMode === 'weekly' && (
                    <motion.span
                      layoutId="calendar-view-mode"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-md bg-white dark:bg-zinc-800 shadow-sm"
                    />
                  )}
                  <span className="relative z-10">Mingguan</span>
                </button>
              </div>
            </div>
          </div>

          <motion.div
            key={`${viewMode}-${format(cursorDate, 'yyyy-MM-dd')}`}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.12, ease: 'easeOut' }}
            className="mt-3.5 sm:mt-4 grid grid-cols-7 gap-1 sm:gap-1.5 text-center"
          >
            {WEEKDAY_HEADERS.map((h) => (
              <div key={h} className="py-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                {h}
              </div>
            ))}

            {calendarDays.map(({ key, inCurrentMonth }) => {
              const ev = evaluateDayDiscipline(key, todayKey, calcInput, trackingStartDate);
              const isSelected = key === selectedKey;
              const isToday = key === todayKey;
              const dayNum = Number(key.slice(8, 10));
              const sp = ev.splitId ? splitMap.get(ev.splitId) : undefined;

              const statusColor = (() => {
                if (ev.status === DisciplineStatus.DISCIPLINED_WORKOUT) {
                  return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15';
                }
                if (ev.status === DisciplineStatus.DISCIPLINED_REST) {
                  return 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/15';
                }
                if (ev.status === DisciplineStatus.MISSED) {
                  return 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/15';
                }
                if (ev.status === DisciplineStatus.PENDING) {
                  return 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/15';
                }
                return 'border-zinc-200 dark:border-zinc-800/70 bg-transparent text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40';
              })();

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setSelectedKey(key);
                    setEditingOverride(false);
                  }}
                  aria-label={`Tanggal ${formatDateKeyDisplay(key, 'd MMMM yyyy')}${sp?.name ? `, ${sp.name}` : ''}`}
                  title={sp?.name}
                  className={cn(
                    'min-h-[52px] sm:min-h-[64px] p-1 sm:p-1.5 rounded-lg border flex flex-col items-start justify-between text-left transition-[background-color,border-color,box-shadow,transform] duration-100 hover:-translate-y-px active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer',
                    statusColor,
                    !inCurrentMonth && 'opacity-40',
                    isSelected &&
                      'ring-2 ring-emerald-500 ring-offset-1 ring-offset-white dark:ring-offset-zinc-900',
                    isToday && !isSelected && 'ring-1 ring-zinc-400 dark:ring-zinc-500'
                  )}
                >
                  <div className="w-full flex items-center justify-between gap-0.5">
                    <span className="text-[11px] sm:text-xs font-mono tabular-nums font-semibold">
                      {dayNum}
                    </span>
                    {ev.status === DisciplineStatus.DISCIPLINED_WORKOUT && (
                      <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 text-emerald-500" />
                    )}
                    {ev.status === DisciplineStatus.MISSED && (
                      <XCircle className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 text-rose-500" />
                    )}
                    {ev.status === DisciplineStatus.DISCIPLINED_REST && (
                      <Moon className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 text-sky-500" />
                    )}
                    {ev.status === DisciplineStatus.PENDING && (
                      <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 text-amber-500" />
                    )}
                  </div>
                </button>
              );
            })}
          </motion.div>

          <div className="mt-4 pt-3 border-t border-zinc-200 dark:border-zinc-800/80 flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-zinc-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-500" /> Selesai
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Moon className="w-3.5 h-3.5 text-sky-500" /> Istirahat
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-500" /> Menunggu
            </span>
            <span className="inline-flex items-center gap-1.5">
              <XCircle className="w-3.5 h-3.5 text-rose-500" /> Terlewat
            </span>
          </div>
        </Panel>

        {/* Selected Date Detail */}
        <Panel className="lg:col-span-5 p-4 sm:p-5 space-y-4 sm:space-y-5">
          <div className="flex items-start justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800/80 pb-4">
            <div className="min-w-0">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Detail Tanggal</p>
              <h3 className="mt-1 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {formatDateKeyDisplay(selectedKey)}
              </h3>
              <div className="mt-2">{renderStatusLabel(selectedEval.status)}</div>
            </div>
            <Button variant="outline" size="sm" className="shrink-0" onClick={openOverrideEditor}>
              Ubah Jadwal
            </Button>
          </div>

          {editingOverride ? (
            <form onSubmit={handleSaveOverride} className="space-y-4">
              <div>
                <FieldLabel htmlFor="ov-mode">Jenis Jadwal Tanggal Ini</FieldLabel>
                <Select
                  id="ov-mode"
                  value={overrideMode}
                  onChange={(e) =>
                    setOverrideMode(e.target.value as 'split' | 'rest' | 'unscheduled')
                  }
                >
                  <option value="split">Jadwalkan Program Latihan</option>
                  <option value="rest">Jadikan Hari Istirahat</option>
                  <option value="unscheduled">Kosongkan Jadwal</option>
                </Select>
              </div>

              {overrideMode === 'split' && (
                <div>
                  <FieldLabel htmlFor="ov-split">Pilih Program Split</FieldLabel>
                  <Select
                    id="ov-split"
                    value={overrideSplitId}
                    onChange={(e) => setOverrideSplitId(e.target.value)}
                  >
                    {splits.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              <div>
                <FieldLabel htmlFor="ov-note">Catatan Harian</FieldLabel>
                <Textarea
                  id="ov-note"
                  rows={2}
                  placeholder="Catatan jadwal atau kondisi latihan..."
                  value={overrideNote}
                  onChange={(e) => setOverrideNote(e.target.value)}
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5">
                {selectedOverride ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full sm:w-auto"
                    onClick={handleResetOverride}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Ikut Jadwal Mingguan
                  </Button>
                ) : (
                  <span className="hidden sm:inline" />
                )}
                <div className="flex items-center gap-2 [&>button]:flex-1 sm:[&>button]:flex-initial">
                  <Button variant="outline" size="sm" onClick={() => setEditingOverride(false)}>
                    Batal
                  </Button>
                  <Button type="submit" size="sm" disabled={savingOverride}>
                    {savingOverride ? 'Menyimpan...' : 'Simpan'}
                  </Button>
                </div>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-zinc-500 dark:text-zinc-400">Program Terjadwal</span>
                <span className="font-semibold text-zinc-900 dark:text-zinc-100 text-right">
                  {selectedEval.isRestDay
                    ? 'Hari Istirahat'
                    : selectedEval.splitName ?? 'Tidak Dijadwalkan'}
                </span>
              </div>

              {selectedEval.note && (
                <div className="rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 p-3 text-xs text-zinc-700 dark:text-zinc-300">
                  {selectedEval.note}
                </div>
              )}

              {!selectedEval.isRestDay && selectedEval.splitId && dayExercises.length > 0 && (
                <div className="divide-y divide-zinc-200 dark:divide-zinc-800/70 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                  {dayExercises.map((ex) => {
                    const isDone = selectedEval.completedExerciseIds.includes(ex.id);
                    const isFuture = selectedKey > todayKey;
                    const activeVar = ex.variations.find((v) => v.id === ex.activeVariationId);

                    return (
                      <div
                        key={ex.id}
                        className="px-3 sm:px-3.5 py-3 flex items-center justify-between gap-2.5 bg-white dark:bg-zinc-900"
                      >
                        <div className="min-w-0">
                          <p
                            className={cn(
                              'break-words text-sm font-medium',
                              isDone
                                ? 'line-through text-zinc-400 dark:text-zinc-500'
                                : 'text-zinc-900 dark:text-zinc-100'
                            )}
                          >
                            {ex.name}
                          </p>
                          <p className="break-words text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                            {ex.targetSets} × {ex.targetReps} ·{' '}
                            {ex.loadType === 'bodyweight'
                              ? `Bodyweight${ex.weightKg > 0 ? ` + ${ex.weightKg} kg` : ''}`
                              : `${ex.weightKg} kg`}
                            {activeVar ? ` · ${activeVar.name}` : ''}
                          </p>
                        </div>
                        <Button
                          variant={isDone ? 'outline' : 'secondary'}
                          size="sm"
                          disabled={isFuture}
                          onClick={() => handleToggleExercise(ex, isDone)}
                        >
                          {isFuture ? 'Mendatang' : isDone ? 'Batalkan' : 'Selesai'}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Sessions recorded on selected date */}
              {selectedDateSessions.length > 0 && (
                <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800/80 space-y-2">
                  <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Sesi Tercatat pada Tanggal Ini
                  </p>
                  {selectedDateSessions.map((sess) => (
                    <div
                      key={sess.id}
                      className="rounded-lg border border-zinc-200 dark:border-zinc-800 px-3.5 py-2.5 text-xs flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="break-words font-semibold text-zinc-900 dark:text-zinc-100">
                          {sess.splitNameSnapshot}
                        </p>
                        <p className="text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                          {formatDurationHuman(sess.durationSeconds)} · {formatVolume(sess.totalVolumeKg)}
                          {sess.rating ? ` · ★ ${sess.rating}/5` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setIsHistoryCollapsed(false);
                            setExpandedHistoryId(sess.id);
                            window.setTimeout(() => {
                              document
                                .getElementById(`history-sess-${sess.id}`)
                                ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                            }, 50);
                          }}
                        >
                          Lihat
                        </Button>
                        {!activeSession && (
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={resumingSessionId !== null}
                            onClick={() => handleResumeSession(sess)}
                          >
                            <Play className="w-3.5 h-3.5" />
                            {resumingSessionId === sess.id ? 'Membuka...' : 'Lanjutkan'}
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </Panel>
      </div>

      {/* Workout History with Set Details & Simple Rating */}
      <Panel className="order-3 overflow-hidden">
        <div
          className={cn(
            'px-4 sm:px-5 py-4 flex items-center justify-between gap-3',
            !isHistoryCollapsed && 'border-b border-zinc-200 dark:border-zinc-800/80'
          )}
        >
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Riwayat Sesi Latihan ({completedSessions.length})
            </h3>
            {!isHistoryCollapsed && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Catatan sesi, rating latihan, set, repetisi, beban, dan status penyelesaian.
              </p>
            )}
          </div>

          <button
            type="button"
            aria-expanded={!isHistoryCollapsed}
            aria-label={
              isHistoryCollapsed
                ? 'Buka Riwayat Sesi Latihan'
                : 'Minimize Riwayat Sesi Latihan'
            }
            onClick={() => setIsHistoryCollapsed((prev) => !prev)}
            className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] shrink-0 flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 hover:border-zinc-300 dark:hover:bg-zinc-800 dark:hover:border-zinc-700 active:scale-[0.95] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer"
          >
            {isHistoryCollapsed ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </button>
        </div>

        <AnimatePresence initial={false}>
          {!isHistoryCollapsed && (
            <motion.div
              key="history-body"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              className="overflow-hidden"
            >
              {completedSessions.length === 0 ? (
                <EmptyState
                  title="Belum ada riwayat sesi latihan"
                  description="Pilih tanggal di kalender atau tekan Mulai Latihan untuk mencatat sesi latihan pertama Anda."
                />
              ) : (
                <div className="divide-y divide-zinc-200 dark:divide-zinc-800/70">
                  {completedSessions.map((sess) => {
                    const isExpanded = expandedHistoryId === sess.id;
                    const sessExs = sessionExercises
                      .filter((se) => se.sessionId === sess.id)
                      .sort((a, b) => a.sortOrder - b.sortOrder);

                    return (
                      <div
                        key={sess.id}
                        id={`history-sess-${sess.id}`}
                        className="p-4 sm:p-5 space-y-3 transition-colors duration-150 hover:bg-zinc-50/70 dark:hover:bg-white/[0.015]"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                              {sess.splitNameSnapshot}
                            </p>
                            <p className="mt-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-900/70 px-2.5 py-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span>{formatDateKeyDisplay(sess.dateKey, 'EEE, d MMM yyyy')}</span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                <Clock className="w-3 h-3" />
                                {formatDurationHuman(sess.durationSeconds)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-medium">
                                {formatVolume(sess.totalVolumeKg)}
                              </span>
                            </p>
                            {sess.notes && (
                              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">
                                Catatan: {sess.notes}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2">
                            <RatingPicker
                              value={sess.rating}
                              onChange={(r) => workoutRepository.updateSessionRating(sess.id, r)}
                            />
                            <div className="flex items-center gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setExpandedHistoryId(isExpanded ? null : sess.id)}
                              >
                                {isExpanded ? 'Tutup' : 'Detail'}
                              </Button>
                              <button
                                type="button"
                                aria-label={`Hapus sesi ${sess.splitNameSnapshot}`}
                                onClick={() => setSessionToDelete(sess)}
                                className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10 active:scale-95 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>

                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <motion.div
                              key={`detail-${sess.id}`}
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.14, ease: 'easeOut' }}
                              className="overflow-hidden"
                            >
                              <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800/70 space-y-3">
                                {sessExs.length === 0 ? (
                                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                    Tidak ada detail set pada sesi ini.
                                  </p>
                                ) : (
                                  sessExs.map((se) => {
                                    const seSets = sets
                                      .filter((s) => s.sessionExerciseId === se.id)
                                      .sort((a, b) => a.setNumber - b.setNumber);
                                    return (
                                      <div key={se.id} className="text-xs">
                                        <p className="font-semibold text-zinc-800 dark:text-zinc-200">
                                          {se.exerciseNameSnapshot}
                                          {se.variationNameSnapshot ? ` (${se.variationNameSnapshot})` : ''}
                                        </p>
                                        {se.loadTypeSnapshot === 'bodyweight' && (
                                          <p className="mt-0.5 text-zinc-500 dark:text-zinc-400">
                                            Bodyweight{' '}
                                            {sess.bodyWeightKgSnapshot
                                              ? `${sess.bodyWeightKgSnapshot} kg`
                                              : '(berat badan belum diatur di Profil)'}
                                            {se.additionalWeightKgSnapshot
                                              ? ` + ${se.additionalWeightKgSnapshot} kg`
                                              : ''}
                                          </p>
                                        )}
                                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                                          {seSets.map((st) => (
                                            <span
                                              key={st.id}
                                              className={
                                                st.completed
                                                  ? 'text-zinc-700 dark:text-zinc-300'
                                                  : 'text-zinc-400 dark:text-zinc-500'
                                              }
                                            >
                                              Set {st.setNumber}: {st.weightKg}kg × {st.reps}{' '}
                                              {st.completed ? '✓' : '(belum)'}
                                            </span>
                                          ))}
                                        </div>
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </Panel>

      <ConfirmDialog
        open={!!sessionToDelete}
        onClose={() => setSessionToDelete(null)}
        onConfirm={async () => {
          if (sessionToDelete) {
            await workoutRepository.deleteWorkoutSession(sessionToDelete.id);
            setSessionToDelete(null);
          }
        }}
        title="Hapus Catatan Sesi?"
        message={`Catatan sesi "${sessionToDelete?.splitNameSnapshot}" pada ${sessionToDelete?.dateKey} akan dihapus permanen.`}
        confirmLabel="Hapus Sesi"
      />
    </div>
  );
};
