import type { BmiResult, ExerciseLoadType, Gender } from './types';

export function calculateEffectiveExerciseLoad(
  loadType: ExerciseLoadType,
  additionalWeightKg: number,
  bodyWeightKg?: number | null
): number {
  const additional = Number.isFinite(additionalWeightKg) ? Math.max(0, additionalWeightKg) : 0;
  const bodyWeight =
    loadType === 'bodyweight' &&
    Number.isFinite(bodyWeightKg) &&
    (bodyWeightKg ?? 0) > 0
      ? bodyWeightKg ?? 0
      : 0;
  return Math.round((bodyWeight + additional) * 100) / 100;
}

/**
 * Calculates Body Mass Index: BMI = Weight (kg) / Height (m)^2.
 * Adult classifications are strictly limited to users aged >= 18 (or when age is unspecified).
 */
export function calculateBMI(
  weightKg: number,
  heightCm: number,
  age?: number | null,
  gender?: Gender | null
): BmiResult {
  if (!Number.isFinite(weightKg) || weightKg <= 0) {
    throw new Error('Berat badan harus lebih dari 0 kg.');
  }
  if (!Number.isFinite(heightCm) || heightCm <= 0) {
    throw new Error('Tinggi badan harus lebih dari 0 cm.');
  }
  if (age !== undefined && age !== null && (!Number.isFinite(age) || age < 0 || age > 120)) {
    throw new Error('Usia harus berada di antara 0 dan 120 tahun.');
  }

  const heightMeters = heightCm / 100;
  const rawBmi = weightKg / (heightMeters * heightMeters);
  const bmi = Math.round(rawBmi * 10) / 10;
  const genderNote =
    gender === undefined || gender === null
      ? 'Gender tidak mengubah rumus BMI dewasa.'
      : 'Pilihan gender tersimpan sebagai data profil dan tidak mengubah rumus BMI dewasa.';

  if (age !== undefined && age !== null && age < 18) {
    return {
      bmi,
      category: 'Usia di bawah 18 tahun',
      isAdultClassificationApplied: false,
      note: 'Kategori dewasa tidak diterapkan. Penilaian usia di bawah 18 tahun memerlukan persentil berdasarkan usia dan jenis kelamin; kurva pertumbuhan belum tersedia di aplikasi.',
    };
  }

  let category = 'Normal';
  if (rawBmi < 18.5) {
    category = 'Berat Badan Kurang';
  } else if (rawBmi < 25) {
    category = 'Berat Badan Normal';
  } else if (rawBmi < 30) {
    category = 'Berat Badan Berlebih';
  } else {
    category = 'Obesitas';
  }

  return {
    bmi,
    category,
    isAdultClassificationApplied: true,
    note: `${genderNote} Nilai ini tidak menggantikan evaluasi komposisi tubuh atau saran medis profesional.`,
  };
}

export function calculateSetVolume(reps: number, weightKg: number): number {
  if (!Number.isFinite(reps) || !Number.isFinite(weightKg)) return 0;
  if (reps <= 0 || weightKg <= 0) return 0;
  return Math.round(reps * weightKg * 100) / 100;
}

export function calculateSessionVolume(
  sets: Array<{ reps: number; weightKg: number; completed?: boolean }>
): number {
  let total = 0;
  for (const s of sets) {
    if (s.completed === false) continue;
    total += calculateSetVolume(s.reps, s.weightKg);
  }
  return Math.round(total * 100) / 100;
}

export function formatDurationSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function formatDurationHuman(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  if (hours > 0) {
    return `${hours} jam ${minutes} mnt`;
  }
  if (minutes > 0) {
    return `${minutes} menit`;
  }
  return `${safe} detik`;
}
