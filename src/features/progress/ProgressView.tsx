import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ChevronDown, ChevronUp, Edit3, Plus, Trash2 } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { progressRepository } from '../../data/repository/progressRepository';
import { calculateBMI } from '../../core/calculators';
import { formatDateKeyDisplay } from '../../core/dateKey';
import { bodyMetricEntrySchema, profileGoalSchema } from '../../core/validation';
import { formatHeight, formatWeight } from '../../core/utils';
import type { BodyMetricEntry, Gender, UserProfileGoal } from '../../core/types';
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
} from '../../components/ui/Primitives';

interface ProgressViewProps {
  todayKey: string;
  profile: UserProfileGoal | null;
  bodyMetrics: BodyMetricEntry[];
}

type ProfileFormInput = z.input<typeof profileGoalSchema>;
type ProfileFormOutput = z.output<typeof profileGoalSchema>;
type MetricFormInput = z.input<typeof bodyMetricEntrySchema>;
type MetricFormOutput = z.output<typeof bodyMetricEntrySchema>;

const getFormGender = (gender: Gender | null | undefined): '' | 'female' | 'male' =>
  gender === 'female' || gender === 'male' ? gender : '';

export const ProgressView: React.FC<ProgressViewProps> = ({
  todayKey,
  profile,
  bodyMetrics,
}) => {
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);
  const [isProfileCollapsed, setIsProfileCollapsed] = useState(true);
  const [metricModalOpen, setMetricModalOpen] = useState(false);
  const [editingMetric, setEditingMetric] = useState<BodyMetricEntry | null>(null);
  const [metricToDelete, setMetricToDelete] = useState<BodyMetricEntry | null>(null);

  const profileForm = useForm<ProfileFormInput, unknown, ProfileFormOutput>({
    resolver: zodResolver(profileGoalSchema),
    defaultValues: {
      displayName: profile?.displayName ?? 'Atlet Pribadi',
      gender: getFormGender(profile?.gender),
      age: profile?.age ?? '',
      currentWeightKg: profile?.currentWeightKg ?? '',
      currentHeightCm: profile?.currentHeightCm ?? '',
      targetWeightKg: profile?.targetWeightKg ?? '',
      targetHeightCm: profile?.targetHeightCm ?? '',
      targetDurationWeeks: profile?.targetDurationWeeks ?? '',
      trackingStartDate: profile?.trackingStartDate ?? todayKey,
    },
  });

  useEffect(() => {
    if (profile) {
      profileForm.reset({
        displayName: profile.displayName,
        gender: getFormGender(profile.gender),
        age: profile.age ?? '',
        currentWeightKg: profile.currentWeightKg ?? '',
        currentHeightCm: profile.currentHeightCm ?? '',
        targetWeightKg: profile.targetWeightKg ?? '',
        targetHeightCm: profile.targetHeightCm ?? '',
        targetDurationWeeks: profile.targetDurationWeeks ?? '',
        trackingStartDate: profile.trackingStartDate,
      });
    }
  }, [profile, profileForm]);

  const onSaveProfile = async (values: ProfileFormOutput) => {
    const legacyGender =
      profile?.gender === 'non_binary' || profile?.gender === 'prefer_not_to_say'
        ? profile.gender
        : null;
    await progressRepository.saveProfileGoal({
      ...values,
      gender: values.gender ?? legacyGender,
    });
    setProfileSavedMsg('Profil dan target tubuh berhasil diperbarui.');
  };

  const metricForm = useForm<MetricFormInput, unknown, MetricFormOutput>({
    resolver: zodResolver(bodyMetricEntrySchema),
    defaultValues: {
      dateKey: todayKey,
      weightKg: profile?.currentWeightKg ?? undefined,
      heightCm: profile?.currentHeightCm ?? '',
      bodyFatPercent: '',
      waistCm: '',
      chestCm: '',
      armCm: '',
      notes: '',
    },
  });

  const openAddMetric = () => {
    setEditingMetric(null);
    metricForm.reset({
      dateKey: todayKey,
      weightKg: bodyMetrics[0]?.weightKg ?? profile?.currentWeightKg ?? undefined,
      heightCm: bodyMetrics[0]?.heightCm ?? profile?.currentHeightCm ?? '',
      bodyFatPercent: '',
      waistCm: '',
      chestCm: '',
      armCm: '',
      notes: '',
    });
    setMetricModalOpen(true);
  };

  const openEditMetric = (entry: BodyMetricEntry) => {
    setEditingMetric(entry);
    metricForm.reset({
      dateKey: entry.dateKey,
      weightKg: entry.weightKg,
      heightCm: entry.heightCm ?? '',
      bodyFatPercent: entry.bodyFatPercent ?? '',
      waistCm: entry.waistCm ?? '',
      chestCm: entry.chestCm ?? '',
      armCm: entry.armCm ?? '',
      notes: entry.notes,
    });
    setMetricModalOpen(true);
  };

  const onSaveMetric = async (values: MetricFormOutput) => {
    if (editingMetric) {
      await progressRepository.updateBodyMetricEntry(editingMetric.id, values);
    } else {
      await progressRepository.addBodyMetricEntry(values);
    }
    setMetricModalOpen(false);
  };

  const latestWeight = bodyMetrics[0]?.weightKg ?? profile?.currentWeightKg ?? null;
  const latestHeight =
    bodyMetrics.find((m) => m.heightCm !== null)?.heightCm ?? profile?.currentHeightCm ?? null;

  const bmiResult =
    latestWeight && latestHeight && latestWeight > 0 && latestHeight > 0
      ? calculateBMI(latestWeight, latestHeight, profile?.age, profile?.gender)
      : null;

  const chartData = [...bodyMetrics]
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
    .map((m) => ({
      date: formatDateKeyDisplay(m.dateKey, 'd MMM'),
      weight: m.weightKg,
    }));

  const formatCircumferences = (m: BodyMetricEntry): string => {
    const parts: string[] = [];
    if (m.waistCm !== null) parts.push(`P ${m.waistCm}`);
    if (m.chestCm !== null) parts.push(`D ${m.chestCm}`);
    if (m.armCm !== null) parts.push(`L ${m.armCm}`);
    return parts.length > 0 ? `${parts.join(' · ')} cm` : '—';
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Profile & Optional Body Targets */}
        <Panel className="lg:col-span-7 p-4 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Profil Dasar & Target Tubuh
              </h2>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Data fisik saat ini, tanggal mulai pelacakan, dan target opsional Anda.
              </p>
            </div>
            <button
              type="button"
              aria-expanded={!isProfileCollapsed}
              aria-controls="profile-form-content"
              aria-label={
                isProfileCollapsed
                  ? 'Buka Profil Dasar & Target Tubuh'
                  : 'Minimize Profil Dasar & Target Tubuh'
              }
              onClick={() => setIsProfileCollapsed((collapsed) => !collapsed)}
              className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] shrink-0 flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 hover:border-zinc-300 dark:hover:bg-zinc-800 dark:hover:border-zinc-700 active:scale-[0.95] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer"
            >
              {isProfileCollapsed ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronUp className="w-4 h-4" />
              )}
            </button>
          </div>

          <div id="profile-form-content">
            <AnimatePresence initial={false}>
              {!isProfileCollapsed && (
                <motion.div
                  key="profile-form-content"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.14, ease: 'easeOut' }}
                  className="overflow-hidden"
                >
                  <AnimatePresence>
                    {profileSavedMsg && (
                      <motion.div
                        initial={{ opacity: 0, y: -2 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.12, ease: 'easeOut' }}
                        className="mb-5 rounded-lg border border-emerald-500/40 bg-emerald-500/8 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-400"
                      >
                        {profileSavedMsg}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <form onSubmit={profileForm.handleSubmit(onSaveProfile)} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <FieldLabel htmlFor="prof-name">Nama Panggilan</FieldLabel>
                      <Input id="prof-name" {...profileForm.register('displayName')} />
                      <FieldError message={profileForm.formState.errors.displayName?.message} />
                    </div>
                    <div>
                      <FieldLabel htmlFor="prof-age" hint="Opsional">
                        Usia (tahun)
                      </FieldLabel>
                      <Input id="prof-age" type="number" {...profileForm.register('age')} />
                      <FieldError message={profileForm.formState.errors.age?.message} />
                    </div>
                    <div>
                      <FieldLabel htmlFor="prof-gender" hint="Opsional">
                        Gender
                      </FieldLabel>
                      <Select id="prof-gender" {...profileForm.register('gender')}>
                        <option value="" hidden></option>
                        <option value="female">Perempuan</option>
                        <option value="male">Laki-laki</option>
                      </Select>
                      <FieldError message={profileForm.formState.errors.gender?.message} />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <FieldLabel htmlFor="prof-w">Berat Saat Ini (kg)</FieldLabel>
                      <Input
                        id="prof-w"
                        type="number"
                        step="0.1"
                        {...profileForm.register('currentWeightKg')}
                      />
                      <FieldError message={profileForm.formState.errors.currentWeightKg?.message} />
                    </div>
                    <div>
                      <FieldLabel htmlFor="prof-h">Tinggi Saat Ini (cm)</FieldLabel>
                      <Input
                        id="prof-h"
                        type="number"
                        step="0.5"
                        {...profileForm.register('currentHeightCm')}
                      />
                      <FieldError message={profileForm.formState.errors.currentHeightCm?.message} />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <FieldLabel htmlFor="prof-tw" hint="Opsional">
                        Target Berat (kg)
                      </FieldLabel>
                      <Input
                        id="prof-tw"
                        type="number"
                        step="0.1"
                        {...profileForm.register('targetWeightKg')}
                      />
                      <FieldError message={profileForm.formState.errors.targetWeightKg?.message} />
                    </div>
                    <div>
                      <FieldLabel htmlFor="prof-th" hint="Opsional">
                        Target Tinggi (cm)
                      </FieldLabel>
                      <Input
                        id="prof-th"
                        type="number"
                        step="0.5"
                        {...profileForm.register('targetHeightCm')}
                      />
                      <FieldError message={profileForm.formState.errors.targetHeightCm?.message} />
                    </div>
                    <div>
                      <FieldLabel htmlFor="prof-dur" hint="Minggu · Opsional">
                        Durasi Target
                      </FieldLabel>
                      <Input
                        id="prof-dur"
                        type="number"
                        {...profileForm.register('targetDurationWeeks')}
                      />
                      <FieldError message={profileForm.formState.errors.targetDurationWeeks?.message} />
                    </div>
                  </div>

                  <div>
                    <FieldLabel htmlFor="prof-start" hint="Awal perhitungan streak">
                      Tanggal Mulai Pelacakan
                    </FieldLabel>
                    <Input id="prof-start" type="date" {...profileForm.register('trackingStartDate')} />
                    <FieldError message={profileForm.formState.errors.trackingStartDate?.message} />
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button type="submit" className="w-full sm:w-auto">
                      Simpan Profil
                    </Button>
                  </div>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
          </div>
        </Panel>

        {/* Body Summary & Target Comparison */}
        <Panel className="lg:col-span-5 p-4 sm:p-6 space-y-5">
          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Ringkasan Tubuh
          </h3>

          <div className="grid grid-cols-2 gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800/80">
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Berat Terakhir</p>
              <p className="mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums">
                {formatWeight(latestWeight)}
              </p>
              {profile?.targetWeightKg && (
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                  Target: {formatWeight(profile.targetWeightKg)}
                </p>
              )}
            </div>
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Tinggi Terakhir</p>
              <p className="mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums">
                {formatHeight(latestHeight)}
              </p>
              {profile?.targetHeightCm && (
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                  Target: {formatHeight(profile.targetHeightCm)}
                </p>
              )}
            </div>
          </div>

          {!bmiResult ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Isi berat dan tinggi badan untuk menampilkan referensi indeks massa tubuh.
            </p>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                <span className="text-xs text-zinc-500 dark:text-zinc-400">BMI</span>
                <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  {bmiResult.bmi} · {bmiResult.category}
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                {bmiResult.note}
              </p>
            </div>
          )}
        </Panel>
      </div>

      {/* Simple Weight Progression Chart & Measurement History */}
      <Panel className="overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-zinc-200 dark:border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Perkembangan & Riwayat Pengukuran ({bodyMetrics.length})
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Catatan berat badan, tinggi, persentase lemak tubuh, dan lingkar tubuh.
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            className="w-full sm:w-auto shrink-0"
            onClick={openAddMetric}
          >
            <Plus className="w-4 h-4" />
            Catat Pengukuran
          </Button>
        </div>

        {chartData.length >= 2 && (
          <motion.div
            initial={{ opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            className="p-3 sm:p-5 border-b border-zinc-200 dark:border-zinc-800/80 h-56 sm:h-60"
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--app-border)" opacity={0.8} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--app-text-secondary)' }} />
                <YAxis
                  domain={['auto', 'auto']}
                  tick={{ fontSize: 11, fill: 'var(--app-text-secondary)' }}
                  width={42}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--app-surface)',
                    border: '1px solid var(--app-border)',
                    borderRadius: '8px',
                    color: 'var(--app-text)',
                    fontSize: '12px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="weight"
                  name="Berat (kg)"
                  stroke="var(--app-primary)"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </motion.div>
        )}

        {bodyMetrics.length === 0 ? (
          <EmptyState
            title="Belum ada riwayat pengukuran tubuh"
            description="Tambahkan entri pengukuran pertama Anda untuk mulai mencatat perkembangan berat dan ukuran tubuh."
            actionLabel="Catat Pengukuran Pertama"
            onAction={openAddMetric}
          />
        ) : (
          <>
            {/* Mobile Card List (< sm) */}
            <div className="sm:hidden divide-y divide-zinc-200 dark:divide-zinc-800/70">
              {bodyMetrics.map((m) => {
                const circText = formatCircumferences(m);
                return (
                  <div key={m.id} className="p-4 flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          {formatDateKeyDisplay(m.dateKey, 'd MMM yyyy')}
                        </span>
                        <span className="text-sm font-bold font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                          {formatWeight(m.weightKg)}
                        </span>
                      </div>
                      <p className="text-xs font-mono tabular-nums text-zinc-600 dark:text-zinc-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {m.heightCm !== null && <span>Tinggi {formatHeight(m.heightCm)}</span>}
                        {m.bodyFatPercent !== null && <span>· BF {m.bodyFatPercent}%</span>}
                        {circText !== '—' && <span>· {circText}</span>}
                      </p>
                      {m.notes && (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 break-words">
                          {m.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Ubah entri ${m.dateKey}`}
                        onClick={() => openEditMetric(m)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 active:scale-95 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Hapus entri ${m.dateKey}`}
                        onClick={() => setMetricToDelete(m)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 active:scale-95 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (>= sm) */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800/80 text-zinc-500 dark:text-zinc-400">
                    <th className="py-3 px-4 font-medium">Tanggal</th>
                    <th className="py-3 px-4 font-medium text-right">Berat</th>
                    <th className="py-3 px-4 font-medium text-right">Tinggi</th>
                    <th className="py-3 px-4 font-medium text-right">Body Fat</th>
                    <th className="py-3 px-4 font-medium text-right">Lingkar (P/D/L)</th>
                    <th className="py-3 px-4 font-medium">Catatan</th>
                    <th className="py-3 px-4 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/70">
                  {bodyMetrics.map((m) => (
                    <tr
                      key={m.id}
                      className="hover:bg-zinc-50 dark:hover:bg-zinc-900/40 transition-colors duration-150"
                    >
                      <td className="py-3 px-4 font-medium whitespace-nowrap">
                        {formatDateKeyDisplay(m.dateKey, 'd MMM yyyy')}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                        {formatWeight(m.weightKg)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatHeight(m.heightCm)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {m.bodyFatPercent !== null ? `${m.bodyFatPercent}%` : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatCircumferences(m)}
                      </td>
                      <td className="py-3 px-4 max-w-[200px] whitespace-normal break-words text-zinc-500 dark:text-zinc-400">
                        {m.notes || '—'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          aria-label={`Ubah entri ${m.dateKey}`}
                          onClick={() => openEditMetric(m)}
                          className="inline-flex items-center justify-center rounded-lg p-2 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 active:scale-95 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Hapus entri ${m.dateKey}`}
                          onClick={() => setMetricToDelete(m)}
                          className="inline-flex items-center justify-center rounded-lg p-2 text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 active:scale-95 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 cursor-pointer ml-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Panel>

      {/* Add/Edit Body Metric Modal */}
      <ModalDialog
        open={metricModalOpen}
        onClose={() => setMetricModalOpen(false)}
        title={editingMetric ? 'Ubah Catatan Pengukuran' : 'Tambah Pengukuran Tubuh'}
      >
        <form onSubmit={metricForm.handleSubmit(onSaveMetric)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="bm-date">Tanggal</FieldLabel>
              <Input id="bm-date" type="date" {...metricForm.register('dateKey')} />
              <FieldError message={metricForm.formState.errors.dateKey?.message} />
            </div>
            <div>
              <FieldLabel htmlFor="bm-weight">Berat Badan (kg)</FieldLabel>
              <Input
                id="bm-weight"
                type="number"
                step="0.1"
                {...metricForm.register('weightKg')}
              />
              <FieldError message={metricForm.formState.errors.weightKg?.message} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="bm-height" hint="Opsional">
                Tinggi (cm)
              </FieldLabel>
              <Input
                id="bm-height"
                type="number"
                step="0.5"
                {...metricForm.register('heightCm')}
              />
              <FieldError message={metricForm.formState.errors.heightCm?.message} />
            </div>
            <div>
              <FieldLabel htmlFor="bm-bf" hint="Opsional">
                Lemak Tubuh (%)
              </FieldLabel>
              <Input
                id="bm-bf"
                type="number"
                step="0.1"
                {...metricForm.register('bodyFatPercent')}
              />
              <FieldError message={metricForm.formState.errors.bodyFatPercent?.message} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div>
              <FieldLabel htmlFor="bm-waist" hint="cm">
                Pinggang
              </FieldLabel>
              <Input id="bm-waist" type="number" step="0.5" {...metricForm.register('waistCm')} />
              <FieldError message={metricForm.formState.errors.waistCm?.message} />
            </div>
            <div>
              <FieldLabel htmlFor="bm-chest" hint="cm">
                Dada
              </FieldLabel>
              <Input id="bm-chest" type="number" step="0.5" {...metricForm.register('chestCm')} />
              <FieldError message={metricForm.formState.errors.chestCm?.message} />
            </div>
            <div>
              <FieldLabel htmlFor="bm-arm" hint="cm">
                Lengan
              </FieldLabel>
              <Input id="bm-arm" type="number" step="0.5" {...metricForm.register('armCm')} />
              <FieldError message={metricForm.formState.errors.armCm?.message} />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="bm-notes" hint="Opsional">
              Catatan
            </FieldLabel>
            <Input
              id="bm-notes"
              placeholder="Contoh: Setelah makan / pagi hari"
              {...metricForm.register('notes')}
            />
            <FieldError message={metricForm.formState.errors.notes?.message} />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 pt-2 [&>button]:w-full sm:[&>button]:w-auto">
            <Button variant="outline" onClick={() => setMetricModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={!!metricToDelete}
        onClose={() => setMetricToDelete(null)}
        onConfirm={async () => {
          if (metricToDelete) {
            await progressRepository.deleteBodyMetricEntry(metricToDelete.id);
            setMetricToDelete(null);
          }
        }}
        title="Hapus Catatan Pengukuran?"
        message={`Catatan berat ${metricToDelete?.weightKg} kg pada tanggal ${metricToDelete?.dateKey} akan dihapus permanen.`}
        confirmLabel="Hapus Catatan"
      />
    </div>
  );
};
