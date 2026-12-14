import { z } from 'zod';
import { isValidDateKey } from './dateKey';

export const dateKeySchema = z
  .string()
  .refine(isValidDateKey, { message: 'Tanggal tidak valid. Gunakan format YYYY-MM-DD.' });

export const splitFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Nama program minimal 2 karakter.')
    .max(50, 'Nama program maksimal 50 karakter.'),
  color: z.enum(['emerald', 'sky', 'amber', 'violet', 'rose', 'slate']),
  description: z.string().trim().max(200, 'Deskripsi maksimal 200 karakter.').default(''),
});

export const exerciseFormSchema = z.object({
  splitId: z.string().min(1, 'Pilih program latihan terlebih dahulu.'),
  name: z
    .string()
    .trim()
    .min(2, 'Nama latihan minimal 2 karakter.')
    .max(80, 'Nama latihan maksimal 80 karakter.'),
  targetSets: z.coerce
    .number({ error: 'Jumlah set harus berupa angka.' })
    .int('Jumlah set harus bilangan bulat.')
    .min(1, 'Minimal 1 set.')
    .max(30, 'Maksimal 30 set.'),
  targetReps: z
    .string()
    .trim()
    .min(1, 'Target repetisi wajib diisi.')
    .max(20, 'Target repetisi maksimal 20 karakter.'),
  weightKg: z.coerce
    .number({ error: 'Beban harus berupa angka.' })
    .min(0, 'Beban tidak boleh negatif.')
    .max(1000, 'Beban maksimal 1000 kg.'),
  loadType: z.enum(['external', 'bodyweight']).default('external'),
  notes: z.string().trim().max(300, 'Catatan maksimal 300 karakter.').default(''),
});

export const profileGoalSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'Nama panggilan wajib diisi.')
    .max(60, 'Nama maksimal 60 karakter.'),
  gender: z
    .union([
      z.literal(''),
      z.enum(['female', 'male', 'non_binary', 'prefer_not_to_say']),
      z.null(),
    ])
    .transform((value) => (value === '' ? null : value)),
  age: z
    .union([
      z.literal(''),
      z.null(),
      z.coerce
        .number({ error: 'Usia harus berupa angka.' })
        .int('Usia harus bilangan bulat.')
        .min(5, 'Usia minimal 5 tahun.')
        .max(120, 'Usia maksimal 120 tahun.'),
    ])
    .transform((v) => (v === '' || v === null ? null : v)),
  currentWeightKg: z
    .union([
      z.literal(''),
      z.null(),
      z.coerce
        .number({ error: 'Berat badan harus berupa angka.' })
        .min(20, 'Berat badan minimal 20 kg.')
        .max(400, 'Berat badan maksimal 400 kg.'),
    ])
    .transform((v) => (v === '' || v === null ? null : v)),
  currentHeightCm: z
    .union([
      z.literal(''),
      z.null(),
      z.coerce
        .number({ error: 'Tinggi badan harus berupa angka.' })
        .min(80, 'Tinggi badan minimal 80 cm.')
        .max(260, 'Tinggi badan maksimal 260 cm.'),
    ])
    .transform((v) => (v === '' || v === null ? null : v)),
  targetWeightKg: z
    .union([
      z.literal(''),
      z.null(),
      z.coerce
        .number({ error: 'Target berat harus berupa angka.' })
        .min(20, 'Target berat minimal 20 kg.')
        .max(400, 'Target berat maksimal 400 kg.'),
    ])
    .transform((v) => (v === '' || v === null ? null : v)),
  targetHeightCm: z
    .union([
      z.literal(''),
      z.null(),
      z.coerce
        .number({ error: 'Target tinggi harus berupa angka.' })
        .min(80, 'Target tinggi minimal 80 cm.')
        .max(260, 'Target tinggi maksimal 260 cm.'),
    ])
    .transform((v) => (v === '' || v === null ? null : v)),
  targetDurationWeeks: z
    .union([
      z.literal(''),
      z.null(),
      z.coerce
        .number({ error: 'Durasi target harus berupa angka.' })
        .int('Durasi target harus bilangan bulat.')
        .min(1, 'Minimal 1 minggu.')
        .max(260, 'Maksimal 260 minggu.'),
    ])
    .transform((v) => (v === '' || v === null ? null : v)),
  trackingStartDate: dateKeySchema,
});

export const bodyMetricEntrySchema = z.object({
  dateKey: dateKeySchema,
  weightKg: z.coerce
    .number({ error: 'Berat badan wajib berupa angka.' })
    .min(20, 'Berat badan minimal 20 kg.')
    .max(400, 'Berat badan maksimal 400 kg.'),
  heightCm: z
    .union([
      z.literal(''),
      z.null(),
      z.coerce
        .number({ error: 'Tinggi badan harus berupa angka.' })
        .min(80, 'Tinggi badan minimal 80 cm.')
        .max(260, 'Tinggi badan maksimal 260 cm.'),
    ])
    .transform((v) => (v === '' || v === null ? null : v)),
  bodyFatPercent: z
    .union([
      z.literal(''),
      z.null(),
      z.coerce
        .number({ error: 'Persentase lemak harus berupa angka.' })
        .min(2, 'Persentase lemak minimal 2%.')
        .max(70, 'Persentase lemak maksimal 70%.'),
    ])
    .transform((v) => (v === '' || v === null ? null : v)),
  waistCm: z
    .union([
      z.literal(''),
      z.null(),
      z.coerce
        .number({ error: 'Lingkar pinggang harus berupa angka.' })
        .min(30, 'Lingkar pinggang minimal 30 cm.')
        .max(250, 'Lingkar pinggang maksimal 250 cm.'),
    ])
    .transform((v) => (v === '' || v === null ? null : v)),
  chestCm: z
    .union([
      z.literal(''),
      z.null(),
      z.coerce
        .number({ error: 'Lingkar dada harus berupa angka.' })
        .min(40, 'Lingkar dada minimal 40 cm.')
        .max(250, 'Lingkar dada maksimal 250 cm.'),
    ])
    .transform((v) => (v === '' || v === null ? null : v)),
  armCm: z
    .union([
      z.literal(''),
      z.null(),
      z.coerce
        .number({ error: 'Lingkar lengan harus berupa angka.' })
        .min(10, 'Lingkar lengan minimal 10 cm.')
        .max(100, 'Lingkar lengan maksimal 100 cm.'),
    ])
    .transform((v) => (v === '' || v === null ? null : v)),
  notes: z.string().trim().max(300, 'Catatan maksimal 300 karakter.').default(''),
});

const workoutSessionRecordSchema = z
  .object({
    id: z.string().min(1),
    dateKey: dateKeySchema,
    splitId: z.string().nullable(),
    splitNameSnapshot: z.string(),
    startedAt: z.string().min(1),
    completedAt: z.string().nullable(),
    durationSeconds: z.number().min(0),
    totalVolumeKg: z.number().min(0),
    notes: z.string(),
    rating: z.number().int().min(1).max(5).nullable().optional(),
    status: z.enum(['in_progress', 'completed']),
  })
  .passthrough();

const workoutSplitRecordSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    sortOrder: z.number(),
    createdAt: z.string().min(1),
    updatedAt: z.string().min(1),
  })
  .passthrough();

const exerciseItemRecordSchema = z
  .object({
    id: z.string().min(1),
    splitId: z.string().min(1),
    name: z.string().min(1),
    targetSets: z.number(),
    targetReps: z.string(),
    weightKg: z.number(),
    loadType: z.enum(['external', 'bodyweight']).default('external'),
    sortOrder: z.number(),
    createdAt: z.string().min(1),
    updatedAt: z.string().min(1),
  })
  .passthrough();

const weeklyDayRuleRecordSchema = z
  .object({
    dayOfWeek: z.number().int().min(1).max(7),
    splitId: z.string().nullable(),
    isRestDay: z.boolean(),
    updatedAt: z.string().min(1),
  })
  .passthrough();

const dateOverrideRecordSchema = z
  .object({
    dateKey: dateKeySchema,
    splitId: z.string().nullable(),
    isRestDay: z.boolean(),
    updatedAt: z.string().min(1),
  })
  .passthrough();

const dailyLogRecordSchema = z
  .object({
    id: z.string().min(1),
    dateKey: dateKeySchema,
    exerciseId: z.string().min(1),
    splitId: z.string(),
    completed: z.boolean(),
  })
  .passthrough();

const sessionExerciseRecordSchema = z
  .object({
    id: z.string().min(1),
    sessionId: z.string().min(1),
    exerciseId: z.string().min(1),
    exerciseNameSnapshot: z.string(),
    sortOrder: z.number(),
  })
  .passthrough();

const workoutSetRecordSchema = z
  .object({
    id: z.string().min(1),
    sessionExerciseId: z.string().min(1),
    sessionId: z.string().min(1),
    setNumber: z.number().int().min(1),
    reps: z.number().min(0),
    weightKg: z.number().min(0),
    completed: z.boolean(),
    restSeconds: z.number().min(0),
    completedAt: z.string().nullable(),
  })
  .passthrough();

const userProfileRecordSchema = z
  .object({
    id: z.string().min(1),
    displayName: z.string(),
    gender: z
      .enum(['female', 'male', 'non_binary', 'prefer_not_to_say'])
      .nullable()
      .optional(),
    trackingStartDate: dateKeySchema,
    updatedAt: z.string().min(1),
  })
  .passthrough();

const bodyMetricRecordSchema = z
  .object({
    id: z.string().min(1),
    dateKey: dateKeySchema,
    weightKg: z.number().positive(),
    createdAt: z.string().min(1),
    updatedAt: z.string().min(1),
  })
  .passthrough();

const appSettingsRecordSchema = z
  .object({
    id: z.string().min(1),
    theme: z.enum(['dark', 'light']),
    countRestDaysInDiscipline: z.boolean(),
    defaultRestTimerSeconds: z.number(),
    backupReminderIntervalDays: z.number(),
    updatedAt: z.string().min(1),
  })
  .passthrough();

export const backupPayloadSchema = z.object({
  format: z
    .string()
    .refine((val) => val === 'latihanku-backup', {
      message: 'File bukan cadangan LatihanKu yang valid.',
    }),
  backupVersion: z.number().int().min(1).max(2),
  schemaVersion: z.number().int().min(1).max(3),
  exportedAt: z.string().min(1, 'Timestamp ekspor tidak ditemukan.'),
  data: z.object({
    workoutSplits: z.array(workoutSplitRecordSchema),
    exerciseItems: z.array(exerciseItemRecordSchema),
    weeklyDayRules: z.array(weeklyDayRuleRecordSchema),
    dateScheduleOverrides: z.array(dateOverrideRecordSchema),
    dailyExerciseLogs: z.array(dailyLogRecordSchema),
    workoutSessions: z.array(workoutSessionRecordSchema),
    workoutSessionExercises: z.array(sessionExerciseRecordSchema),
    workoutSets: z.array(workoutSetRecordSchema),
    userProfileGoal: z.array(userProfileRecordSchema),
    bodyMetricEntries: z.array(bodyMetricRecordSchema),
    appSettings: z.array(appSettingsRecordSchema),
  }),
});
