import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowDown, ArrowUp, CalendarPlus, ChevronDown, ChevronUp, Edit3, Plus, Trash2 } from 'lucide-react';
import { programRepository } from '../../data/repository/programRepository';
import { formatDateKeyDisplay, todayDateKey } from '../../core/dateKey';
import { exerciseFormSchema, splitFormSchema } from '../../core/validation';
import { cn, DAY_NAMES_ID, SPLIT_COLOR_TOKENS } from '../../core/utils';
import type {
  DateScheduleOverride,
  DayOfWeek,
  ExerciseItem,
  SplitColor,
  WeeklyDayRule,
  WorkoutSplit,
} from '../../core/types';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  FieldError,
  FieldLabel,
  Input,
  ModalDialog,
  Panel,
  Select,
  Textarea,
} from '../../components/ui/Primitives';

interface ProgramViewProps {
  splits: WorkoutSplit[];
  exercises: ExerciseItem[];
  weeklyRules: WeeklyDayRule[];
  dateOverrides: DateScheduleOverride[];
}

type SplitFormInput = z.input<typeof splitFormSchema>;
type SplitFormOutput = z.output<typeof splitFormSchema>;
type ExerciseFormInput = z.input<typeof exerciseFormSchema>;
type ExerciseFormOutput = z.output<typeof exerciseFormSchema>;

export const ProgramView: React.FC<ProgramViewProps> = ({
  splits,
  exercises,
  weeklyRules,
  dateOverrides,
}) => {
  const [selectedSplitId, setSelectedSplitId] = useState<string>(splits[0]?.id ?? '');
  const activeSplitId = splits.some((s) => s.id === selectedSplitId)
    ? selectedSplitId
    : splits[0]?.id ?? '';
  const activeSplit = splits.find((s) => s.id === activeSplitId) ?? null;
  const [collapsedSplits, setCollapsedSplits] = useState<Record<string, boolean>>({});
  const isSplitCollapsed = activeSplit ? Boolean(collapsedSplits[activeSplit.id]) : false;
  const toggleSplitCollapsed = (splitId: string) =>
    setCollapsedSplits((prev) => ({ ...prev, [splitId]: !prev[splitId] }));
  const [isWeeklyScheduleCollapsed, setIsWeeklyScheduleCollapsed] = useState(true);

  const [splitModalOpen, setSplitModalOpen] = useState(false);
  const [editingSplit, setEditingSplit] = useState<WorkoutSplit | null>(null);
  const [splitToDelete, setSplitToDelete] = useState<WorkoutSplit | null>(null);

  const [exerciseModalOpen, setExerciseModalOpen] = useState(false);
  const [editingExercise, setEditingExercise] = useState<ExerciseItem | null>(null);
  const [exerciseToDelete, setExerciseToDelete] = useState<ExerciseItem | null>(null);

  const [variationDrafts, setVariationDrafts] = useState<Record<string, string>>({});

  // Custom date override modal state
  const [overrideModalOpen, setOverrideModalOpen] = useState(false);
  const [overrideDateKey, setOverrideDateKey] = useState(todayDateKey());
  const [overrideMode, setOverrideMode] = useState<'split' | 'rest' | 'unscheduled'>('split');
  const [overrideSplitId, setOverrideSplitId] = useState<string>(splits[0]?.id ?? '');
  const [overrideNote, setOverrideNote] = useState('');

  const splitMap = useMemo(() => new Map(splits.map((s) => [s.id, s])), [splits]);

  const splitExercises = useMemo(
    () =>
      exercises
        .filter((e) => e.splitId === activeSplitId && !e.isArchived)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [exercises, activeSplitId]
  );

  const splitForm = useForm<SplitFormInput, unknown, SplitFormOutput>({
    resolver: zodResolver(splitFormSchema),
    defaultValues: { name: '', color: 'emerald', description: '' },
  });

  const openCreateSplit = () => {
    setEditingSplit(null);
    splitForm.reset({ name: '', color: 'emerald', description: '' });
    setSplitModalOpen(true);
  };

  const openEditSplit = (split: WorkoutSplit) => {
    setEditingSplit(split);
    splitForm.reset({
      name: split.name,
      color: split.color,
      description: split.description,
    });
    setSplitModalOpen(true);
  };

  const onSubmitSplit = async (values: SplitFormOutput) => {
    if (editingSplit) {
      await programRepository.updateSplit(editingSplit.id, values);
    } else {
      const created = await programRepository.createSplit(values);
      setSelectedSplitId(created.id);
    }
    setSplitModalOpen(false);
  };

  const exerciseForm = useForm<ExerciseFormInput, unknown, ExerciseFormOutput>({
    resolver: zodResolver(exerciseFormSchema),
    defaultValues: {
      splitId: activeSplitId,
      name: '',
      targetSets: 3,
      targetReps: '8-12',
      weightKg: 0,
      notes: '',
    },
  });

  const openCreateExercise = () => {
    setEditingExercise(null);
    exerciseForm.reset({
      splitId: activeSplitId,
      name: '',
      targetSets: 3,
      targetReps: '8-12',
      weightKg: 0,
      notes: '',
    });
    setExerciseModalOpen(true);
  };

  const openEditExercise = (ex: ExerciseItem) => {
    setEditingExercise(ex);
    exerciseForm.reset({
      splitId: ex.splitId,
      name: ex.name,
      targetSets: ex.targetSets,
      targetReps: ex.targetReps,
      weightKg: ex.weightKg,
      notes: ex.notes,
    });
    setExerciseModalOpen(true);
  };

  const onSubmitExercise = async (values: ExerciseFormOutput) => {
    if (editingExercise) {
      await programRepository.updateExercise(editingExercise.id, {
        name: values.name,
        targetSets: values.targetSets,
        targetReps: values.targetReps,
        weightKg: values.weightKg,
        notes: values.notes,
      });
    } else {
      await programRepository.createExercise(values);
    }
    setExerciseModalOpen(false);
  };

  const handleAddVariation = async (exerciseId: string) => {
    const name = (variationDrafts[exerciseId] ?? '').trim();
    if (!name) return;
    await programRepository.addVariation(exerciseId, name);
    setVariationDrafts((prev) => ({ ...prev, [exerciseId]: '' }));
  };

  const handleWeeklyRuleChange = async (dayOfWeek: DayOfWeek, value: string) => {
    if (value === '__rest__') {
      await programRepository.updateWeeklyDayRule(dayOfWeek, 'rest', null);
    } else if (value === '__none__') {
      await programRepository.updateWeeklyDayRule(dayOfWeek, 'unscheduled', null);
    } else {
      await programRepository.updateWeeklyDayRule(dayOfWeek, 'split', value);
    }
  };

  const openOverrideModal = (existing?: DateScheduleOverride) => {
    if (existing) {
      setOverrideDateKey(existing.dateKey);
      setOverrideMode(
        existing.isRestDay ? 'rest' : existing.splitId ? 'split' : 'unscheduled'
      );
      setOverrideSplitId(existing.splitId ?? splits[0]?.id ?? '');
      setOverrideNote(existing.note ?? '');
    } else {
      setOverrideDateKey(todayDateKey());
      setOverrideMode('split');
      setOverrideSplitId(activeSplitId || splits[0]?.id || '');
      setOverrideNote('');
    }
    setOverrideModalOpen(true);
  };

  const handleSaveOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    await programRepository.upsertDateOverride({
      dateKey: overrideDateKey,
      mode: overrideMode,
      splitId: overrideMode === 'split' ? overrideSplitId || splits[0]?.id || null : null,
      note: overrideNote,
    });
    setOverrideModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Splits Selector & Create Split */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 flex flex-wrap items-center gap-2">
          {splits.map((split) => {
            const isActive = split.id === activeSplitId;
            return (
              <button
                key={split.id}
                type="button"
                onClick={() => setSelectedSplitId(split.id)}
                className={cn(
                  'min-h-[44px] sm:min-h-0 sm:h-10 min-w-0 max-w-full px-3.5 py-2 sm:py-0 rounded-lg border text-sm font-medium inline-flex items-center gap-2 transition-all duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer',
                  isActive
                    ? 'border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-semibold shadow-sm'
                    : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#12161B] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 hover:border-zinc-300 dark:hover:bg-zinc-800/70 dark:hover:border-zinc-700'
                )}
              >
                <span
                  className={cn(
                    'w-2.5 h-2.5 rounded-full',
                    SPLIT_COLOR_TOKENS[split.color]?.dot ?? 'bg-zinc-500'
                  )}
                />
                <span className="min-w-0 whitespace-normal break-words leading-tight">{split.name}</span>
              </button>
            );
          })}
        </div>

        <Button
          variant="primary"
          size="sm"
          className="w-full sm:w-auto shrink-0"
          onClick={openCreateSplit}
        >
          <Plus className="w-4 h-4" />
          Tambah Split
        </Button>
      </div>

      {/* Main Split Detail (8 cols) + Weekly & Custom Schedule (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        <Panel className="lg:col-span-8 overflow-hidden">
          {!activeSplit ? (
            <EmptyState
              title="Belum ada program split"
              description="Buat program split pertama Anda untuk menyusun daftar latihan dan jadwal mingguan."
              actionLabel="Buat Split Pertama"
              onAction={openCreateSplit}
            />
          ) : (
            <>
              <div
                className={cn(
                  'px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
                  !isSplitCollapsed && 'border-b border-zinc-200 dark:border-zinc-800/80'
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'w-2.5 h-2.5 rounded-full shrink-0',
                        SPLIT_COLOR_TOKENS[activeSplit.color]?.dot ?? 'bg-zinc-500'
                      )}
                    />
                    <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                      {activeSplit.name}
                    </h2>
                    {isSplitCollapsed && (
                      <span className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                        · {splitExercises.length} gerakan
                      </span>
                    )}
                  </div>
                  {!isSplitCollapsed && activeSplit.description && (
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      {activeSplit.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!isSplitCollapsed && (
                    <>
                      <Button variant="outline" size="sm" onClick={() => openEditSplit(activeSplit)}>
                        <Edit3 className="w-3.5 h-3.5" />
                        Ubah Split
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Hapus split ${activeSplit.name}`}
                        onClick={() => setSplitToDelete(activeSplit)}
                        className="min-w-[44px] sm:min-w-0 text-rose-600 dark:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="primary" size="sm" onClick={openCreateExercise}>
                        <Plus className="w-3.5 h-3.5" />
                        Tambah Gerakan
                      </Button>
                    </>
                  )}
                  <button
                    type="button"
                    aria-expanded={!isSplitCollapsed}
                    aria-label={
                      isSplitCollapsed
                        ? `Buka konten split ${activeSplit.name}`
                        : `Tutup konten split ${activeSplit.name}`
                    }
                    onClick={() => toggleSplitCollapsed(activeSplit.id)}
                    className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 hover:border-zinc-300 dark:hover:bg-zinc-800 dark:hover:border-zinc-700 active:scale-[0.95] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer"
                  >
                    {isSplitCollapsed ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronUp className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <AnimatePresence initial={false}>
                {!isSplitCollapsed && (
                  <motion.div
                    key={`split-body-${activeSplit.id}`}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden"
                  >
                    {splitExercises.length === 0 ? (
                      <EmptyState
                        title="Belum ada gerakan di split ini"
                        description="Tambahkan gerakan latihan beserta target set, repetisi, beban, dan variasinya."
                        actionLabel="Tambah Gerakan"
                        onAction={openCreateExercise}
                      />
                    ) : (
                      <div className="divide-y divide-zinc-200 dark:divide-zinc-800/70">
                        {splitExercises.map((ex, index) => (
                          <div
                            key={ex.id}
                            className="p-4 sm:p-5 space-y-3 transition-colors duration-150 hover:bg-zinc-50/70 dark:hover:bg-white/[0.015]"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs text-zinc-400 tabular-nums">
                                    {String(index + 1).padStart(2, '0')}.
                                  </span>
                                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                    {ex.name}
                                  </h3>
                                </div>
                                <p className="mt-1 text-xs font-mono tabular-nums text-zinc-600 dark:text-zinc-400">
                                  Target: {ex.targetSets} set × {ex.targetReps} rep · Beban {ex.weightKg} kg
                                </p>
                                {ex.notes && (
                                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                                    {ex.notes}
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5 sm:gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={index === 0}
                                  aria-label={`Naikkan urutan ${ex.name}`}
                                  onClick={() =>
                                    programRepository.reorderExercise(activeSplit.id, ex.id, 'up')
                                  }
                                  className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 hover:border-zinc-300 dark:hover:bg-zinc-800 dark:hover:border-zinc-700 active:scale-95 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={index === splitExercises.length - 1}
                                  aria-label={`Turunkan urutan ${ex.name}`}
                                  onClick={() =>
                                    programRepository.reorderExercise(activeSplit.id, ex.id, 'down')
                                  }
                                  className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 hover:border-zinc-300 dark:hover:bg-zinc-800 dark:hover:border-zinc-700 active:scale-95 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  aria-label={`Edit ${ex.name}`}
                                  onClick={() => openEditExercise(ex)}
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  Ubah
                                </Button>
                                <button
                                  type="button"
                                  aria-label={`Hapus ${ex.name}`}
                                  onClick={() => setExerciseToDelete(ex)}
                                  className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 active:scale-95 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                      {/* Variations Management */}
                      <div className="pt-2.5 border-t border-zinc-100 dark:border-zinc-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <label
                            htmlFor={`var-${ex.id}`}
                            className="text-xs text-zinc-500 dark:text-zinc-400 shrink-0"
                          >
                            Variasi Aktif:
                          </label>
                          <Select
                            id={`var-${ex.id}`}
                            className="h-11 sm:h-9 text-base sm:text-xs flex-1 min-w-0 sm:flex-initial sm:max-w-[240px]"
                            value={ex.activeVariationId ?? ''}
                            onChange={(e) =>
                              programRepository.setActiveVariation(
                                ex.id,
                                e.target.value || null
                              )
                            }
                          >
                            <option value="">Standar (Tanpa Variasi)</option>
                            {ex.variations.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.name}
                              </option>
                            ))}
                          </Select>
                          {ex.activeVariationId && (
                            <button
                              type="button"
                              aria-label="Hapus variasi aktif"
                              onClick={() =>
                                programRepository.deleteVariation(ex.id, ex.activeVariationId!)
                              }
                              className="min-h-[44px] px-2 sm:min-h-0 sm:px-0 text-xs text-rose-500 hover:underline cursor-pointer shrink-0"
                            >
                              Hapus
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-2 sm:gap-1.5">
                          <Input
                            className="h-11 sm:h-9 text-base sm:text-xs flex-1 sm:flex-initial sm:w-44"
                            placeholder="Tambah variasi baru..."
                            value={variationDrafts[ex.id] ?? ''}
                            onChange={(e) =>
                              setVariationDrafts((prev) => ({ ...prev, [ex.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddVariation(ex.id);
                              }
                            }}
                          />
                          <Button
                            variant="outline"
                            size="sm"
                            className="shrink-0"
                            onClick={() => handleAddVariation(ex.id)}
                          >
                            Tambah
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}
        </Panel>

        {/* Right Column: Weekly Schedule & Custom Date Overrides */}
        <div className="lg:col-span-4 space-y-5 sm:space-y-6">
          <Panel className="p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Jadwal Mingguan & Hari Istirahat
                </h3>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Perubahan berlaku mulai hari ini ke depan tanpa mengubah riwayat tanggal lampau.
                </p>
              </div>
              <button
                type="button"
                aria-expanded={!isWeeklyScheduleCollapsed}
                aria-controls="weekly-schedule-content"
                aria-label={
                  isWeeklyScheduleCollapsed
                    ? 'Buka Jadwal Mingguan & Hari Istirahat'
                    : 'Minimize Jadwal Mingguan & Hari Istirahat'
                }
                onClick={() => setIsWeeklyScheduleCollapsed((collapsed) => !collapsed)}
                className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] shrink-0 flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 hover:border-zinc-300 dark:hover:bg-zinc-800 dark:hover:border-zinc-700 active:scale-[0.95] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer"
              >
                {isWeeklyScheduleCollapsed ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronUp className="w-4 h-4" />
                )}
              </button>
            </div>

            <AnimatePresence initial={false}>
              {!isWeeklyScheduleCollapsed && (
                <motion.div
                  id="weekly-schedule-content"
                  key="weekly-schedule-content"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="overflow-hidden"
                >
                  <div className="space-y-3">
                    {([1, 2, 3, 4, 5, 6, 7] as DayOfWeek[]).map((dayNum) => {
                      const rule = weeklyRules.find((r) => r.dayOfWeek === dayNum);
                      const val = rule?.isRestDay
                        ? '__rest__'
                        : rule?.splitId
                          ? rule.splitId
                          : '__none__';

                      return (
                        <div key={dayNum} className="flex items-center justify-between gap-3">
                          <label
                            htmlFor={`week-day-${dayNum}`}
                            className="text-xs font-medium text-zinc-700 dark:text-zinc-300 w-20 shrink-0"
                          >
                            {DAY_NAMES_ID[dayNum].full}
                          </label>
                          <Select
                            id={`week-day-${dayNum}`}
                            className="h-11 sm:h-10 text-base sm:text-xs"
                            value={val}
                            onChange={(e) => handleWeeklyRuleChange(dayNum, e.target.value)}
                          >
                            <option value="__rest__">Hari Istirahat</option>
                            <option value="__none__">Tidak Dijadwalkan</option>
                            {splits.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </Select>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </Panel>

          {/* Custom Schedule for Specific Dates */}
          <Panel className="p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Jadwal Tanggal Khusus
                </h3>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Override jadwal untuk tanggal tertentu.
                </p>
              </div>
              <Button variant="outline" size="sm" className="shrink-0" onClick={() => openOverrideModal()}>
                <CalendarPlus className="w-3.5 h-3.5" />
                Atur
              </Button>
            </div>

            {dateOverrides.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Belum ada jadwal khusus. Semua tanggal mengikuti pola mingguan.
              </p>
            ) : (
              <div className="divide-y divide-zinc-200 dark:divide-zinc-800/70 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
                {dateOverrides.slice(0, 8).map((ov) => {
                  const splitName = ov.isRestDay
                    ? 'Hari Istirahat'
                    : (ov.splitId ? splitMap.get(ov.splitId)?.name : null) ??
                      ov.splitNameSnapshot ??
                      'Tidak Dijadwalkan';
                  return (
                    <div
                      key={ov.dateKey}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white dark:bg-[#0F1318]"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {formatDateKeyDisplay(ov.dateKey, 'd MMM yyyy')} · {splitName}
                        </p>
                        {ov.note && (
                          <p className="break-words text-[11px] text-zinc-500 dark:text-zinc-400">
                            {ov.note}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Ubah jadwal ${ov.dateKey}`}
                          onClick={() => openOverrideModal(ov)}
                          className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Hapus jadwal khusus ${ov.dateKey}`}
                          onClick={() => programRepository.deleteDateOverride(ov.dateKey)}
                          className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center rounded-lg text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        </div>
      </div>

      {/* Split Modal */}
      <ModalDialog
        open={splitModalOpen}
        onClose={() => setSplitModalOpen(false)}
        title={editingSplit ? 'Ubah Program Split' : 'Buat Program Split Baru'}
      >
        <form onSubmit={splitForm.handleSubmit(onSubmitSplit)} className="space-y-4">
          <div>
            <FieldLabel htmlFor="split-name">Nama Split</FieldLabel>
            <Input
              id="split-name"
              placeholder="Contoh: Upper / Core"
              {...splitForm.register('name')}
            />
            <FieldError message={splitForm.formState.errors.name?.message} />
          </div>

          <div>
            <FieldLabel htmlFor="split-color">Warna Identitas</FieldLabel>
            <Select id="split-color" {...splitForm.register('color')}>
              {(Object.keys(SPLIT_COLOR_TOKENS) as SplitColor[]).map((c) => (
                <option key={c} value={c}>
                  {SPLIT_COLOR_TOKENS[c].label}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <FieldLabel htmlFor="split-desc" hint="Opsional">
              Deskripsi
            </FieldLabel>
            <Textarea
              id="split-desc"
              rows={2}
              placeholder="Fokus otot dan tujuan sesi..."
              {...splitForm.register('description')}
            />
            <FieldError message={splitForm.formState.errors.description?.message} />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 pt-2 [&>button]:w-full sm:[&>button]:w-auto">
            <Button variant="outline" onClick={() => setSplitModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit">Simpan Split</Button>
          </div>
        </form>
      </ModalDialog>

      {/* Exercise Modal */}
      <ModalDialog
        open={exerciseModalOpen}
        onClose={() => setExerciseModalOpen(false)}
        title={editingExercise ? 'Ubah Gerakan Latihan' : 'Tambah Gerakan Latihan'}
      >
        <form onSubmit={exerciseForm.handleSubmit(onSubmitExercise)} className="space-y-4">
          <input type="hidden" {...exerciseForm.register('splitId')} />
          <div>
            <FieldLabel htmlFor="ex-name">Nama Gerakan</FieldLabel>
            <Input
              id="ex-name"
              placeholder="Contoh: Push Up"
              {...exerciseForm.register('name')}
            />
            <FieldError message={exerciseForm.formState.errors.name?.message} />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <FieldLabel htmlFor="ex-sets">Target Set</FieldLabel>
              <Input id="ex-sets" type="number" {...exerciseForm.register('targetSets')} />
              <FieldError message={exerciseForm.formState.errors.targetSets?.message} />
            </div>
            <div>
              <FieldLabel htmlFor="ex-reps">Repetisi</FieldLabel>
              <Input id="ex-reps" placeholder="8-12" {...exerciseForm.register('targetReps')} />
              <FieldError message={exerciseForm.formState.errors.targetReps?.message} />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <FieldLabel htmlFor="ex-weight">Beban (kg)</FieldLabel>
              <Input
                id="ex-weight"
                type="number"
                step="0.5"
                {...exerciseForm.register('weightKg')}
              />
              <FieldError message={exerciseForm.formState.errors.weightKg?.message} />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="ex-notes" hint="Opsional">
              Catatan Gerakan
            </FieldLabel>
            <Textarea
              id="ex-notes"
              rows={2}
              placeholder="Tempo, posisi genggaman, atau petunjuk form..."
              {...exerciseForm.register('notes')}
            />
            <FieldError message={exerciseForm.formState.errors.notes?.message} />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 pt-2 [&>button]:w-full sm:[&>button]:w-auto">
            <Button variant="outline" onClick={() => setExerciseModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit">Simpan Gerakan</Button>
          </div>
        </form>
      </ModalDialog>

      {/* Custom Date Override Modal */}
      <ModalDialog
        open={overrideModalOpen}
        onClose={() => setOverrideModalOpen(false)}
        title="Jadwal Khusus Tanggal Tertentu"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveOverride} className="space-y-4">
          <div>
            <FieldLabel htmlFor="prog-ov-date">Tanggal</FieldLabel>
            <Input
              id="prog-ov-date"
              type="date"
              value={overrideDateKey}
              onChange={(e) => setOverrideDateKey(e.target.value)}
              required
            />
          </div>

          <div>
            <FieldLabel htmlFor="prog-ov-mode">Jenis Jadwal</FieldLabel>
            <Select
              id="prog-ov-mode"
              value={overrideMode}
              onChange={(e) =>
                setOverrideMode(e.target.value as 'split' | 'rest' | 'unscheduled')
              }
            >
              <option value="split">Program Latihan</option>
              <option value="rest">Hari Istirahat</option>
              <option value="unscheduled">Tidak Dijadwalkan</option>
            </Select>
          </div>

          {overrideMode === 'split' && (
            <div>
              <FieldLabel htmlFor="prog-ov-split">Program Split</FieldLabel>
              <Select
                id="prog-ov-split"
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
            <FieldLabel htmlFor="prog-ov-note" hint="Opsional">
              Catatan
            </FieldLabel>
            <Input
              id="prog-ov-note"
              placeholder="Contoh: Tukar hari latihan"
              value={overrideNote}
              onChange={(e) => setOverrideNote(e.target.value)}
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 pt-2 [&>button]:w-full sm:[&>button]:w-auto">
            <Button variant="outline" onClick={() => setOverrideModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit">Simpan Jadwal</Button>
          </div>
        </form>
      </ModalDialog>

      {/* Delete Confirmations */}
      <ConfirmDialog
        open={!!splitToDelete}
        onClose={() => setSplitToDelete(null)}
        onConfirm={async () => {
          if (splitToDelete) {
            await programRepository.deleteSplit(splitToDelete.id);
            setSplitToDelete(null);
          }
        }}
        title="Hapus Program Split?"
        message={`Program "${splitToDelete?.name}" akan dihapus dari daftar aktif. Riwayat sesi latihan dan log yang pernah tercatat tetap aman tersimpan.`}
        confirmLabel="Hapus Split"
      />

      <ConfirmDialog
        open={!!exerciseToDelete}
        onClose={() => setExerciseToDelete(null)}
        onConfirm={async () => {
          if (exerciseToDelete) {
            await programRepository.deleteExercise(exerciseToDelete.id);
            setExerciseToDelete(null);
          }
        }}
        title="Hapus Gerakan Latihan?"
        message={`Gerakan "${exerciseToDelete?.name}" akan dihapus dari program aktif. Catatan sesi terdahulu tidak akan terhapus.`}
        confirmLabel="Hapus Gerakan"
      />
    </div>
  );
};
