import { calculateEffectiveExerciseLoad, calculateSessionVolume } from '../../core/calculators';
import { createId } from '../../core/utils';
import type {
  DailyExerciseLog,
  ExerciseItem,
  WorkoutSession,
  WorkoutSessionExercise,
  WorkoutSet,
  WorkoutSplit,
} from '../../core/types';
import { db } from '../database/database';

export const workoutRepository = {
  async toggleDailyExerciseCompletion(params: {
    dateKey: string;
    exerciseId: string;
    splitId: string;
    variationName: string | null;
    completed: boolean;
    notes?: string;
  }): Promise<void> {
    const nowIso = new Date().toISOString();
    await db.transaction('rw', db.dailyExerciseLogs, async () => {
      const existing = await db.dailyExerciseLogs
        .where('[dateKey+exerciseId]')
        .equals([params.dateKey, params.exerciseId])
        .toArray();

      if (existing.length > 1) {
        const extraIds = existing.slice(1).map((e) => e.id);
        await db.dailyExerciseLogs.bulkDelete(extraIds);
      }

      const primary = existing[0];
      if (!params.completed) {
        if (primary) {
          await db.dailyExerciseLogs.delete(primary.id);
        }
        return;
      }

      const record: DailyExerciseLog = {
        id: primary?.id ?? createId('dlog'),
        dateKey: params.dateKey,
        exerciseId: params.exerciseId,
        splitId: params.splitId,
        variationName: params.variationName,
        completed: true,
        completedAt: nowIso,
        notes: params.notes ?? primary?.notes ?? '',
      };
      await db.dailyExerciseLogs.put(record);
    });
  },

  async startWorkoutSession(params: {
    dateKey: string;
    split: WorkoutSplit | null;
    exercises: ExerciseItem[];
    bodyWeightKg: number | null;
  }): Promise<WorkoutSession> {
    const nowIso = new Date().toISOString();
    const sessionId = createId('sess');
    const bodyWeightKgSnapshot =
      typeof params.bodyWeightKg === 'number' &&
      Number.isFinite(params.bodyWeightKg) &&
      params.bodyWeightKg > 0
        ? params.bodyWeightKg
        : null;
    const session: WorkoutSession = {
      id: sessionId,
      dateKey: params.dateKey,
      splitId: params.split?.id ?? null,
      splitNameSnapshot: params.split?.name ?? 'Sesi Latihan Bebas',
      startedAt: nowIso,
      completedAt: null,
      durationSeconds: 0,
      totalVolumeKg: 0,
      bodyWeightKgSnapshot,
      notes: '',
      rating: null,
      status: 'in_progress',
    };

    const sessionExercises: WorkoutSessionExercise[] = [];
    const sets: WorkoutSet[] = [];

    const sortedExercises = [...params.exercises].sort((a, b) => a.sortOrder - b.sortOrder);
    for (let i = 0; i < sortedExercises.length; i++) {
      const ex = sortedExercises[i];
      const activeVar = ex.variations.find((v) => v.id === ex.activeVariationId);
      const sessExId = createId('sex');
      sessionExercises.push({
        id: sessExId,
        sessionId,
        exerciseId: ex.id,
        exerciseNameSnapshot: ex.name,
        loadTypeSnapshot: ex.loadType,
        additionalWeightKgSnapshot: ex.weightKg,
        variationNameSnapshot: activeVar?.name ?? null,
        targetSets: ex.targetSets,
        targetReps: ex.targetReps,
        sortOrder: i,
        notes: ex.notes,
      });

      const parsedReps = parseInt(ex.targetReps, 10);
      const defaultReps = Number.isFinite(parsedReps) && parsedReps > 0 ? parsedReps : 10;

      for (let sNum = 1; sNum <= ex.targetSets; sNum++) {
        sets.push({
          id: createId('set'),
          sessionExerciseId: sessExId,
          sessionId,
          setNumber: sNum,
          reps: defaultReps,
          weightKg: calculateEffectiveExerciseLoad(ex.loadType, ex.weightKg, bodyWeightKgSnapshot),
          completed: false,
          restSeconds: 0,
          completedAt: null,
        });
      }
    }

    await db.transaction(
      'rw',
      [db.workoutSessions, db.workoutSessionExercises, db.workoutSets],
      async () => {
        await db.workoutSessions.put(session);
        if (sessionExercises.length > 0) {
          await db.workoutSessionExercises.bulkPut(sessionExercises);
        }
        if (sets.length > 0) {
          await db.workoutSets.bulkPut(sets);
        }
      }
    );

    return session;
  },

  async addSetToSessionExercise(sessionId: string, sessionExerciseId: string): Promise<WorkoutSet> {
    const existingSets = await db.workoutSets
      .where('sessionExerciseId')
      .equals(sessionExerciseId)
      .toArray();
    const sorted = existingSets.sort((a, b) => a.setNumber - b.setNumber);
    const lastSet = sorted[sorted.length - 1];

    const newSet: WorkoutSet = {
      id: createId('set'),
      sessionExerciseId,
      sessionId,
      setNumber: sorted.length + 1,
      reps: lastSet?.reps ?? 10,
      weightKg: lastSet?.weightKg ?? 0,
      completed: false,
      restSeconds: 0,
      completedAt: null,
    };

    await db.workoutSets.put(newSet);
    return newSet;
  },

  async updateWorkoutSet(
    setId: string,
    patch: Partial<Pick<WorkoutSet, 'reps' | 'weightKg' | 'completed' | 'restSeconds'>>
  ): Promise<void> {
    const existing = await db.workoutSets.get(setId);
    if (!existing) return;
    const nextCompleted = patch.completed !== undefined ? patch.completed : existing.completed;
    await db.workoutSets.update(setId, {
      ...patch,
      completedAt: nextCompleted ? existing.completedAt ?? new Date().toISOString() : null,
    });
  },

  async deleteWorkoutSet(setId: string, sessionExerciseId: string): Promise<void> {
    await db.transaction('rw', db.workoutSets, async () => {
      await db.workoutSets.delete(setId);
      const remaining = (
        await db.workoutSets.where('sessionExerciseId').equals(sessionExerciseId).toArray()
      ).sort((a, b) => a.setNumber - b.setNumber);
      for (let i = 0; i < remaining.length; i++) {
        await db.workoutSets.update(remaining[i].id, { setNumber: i + 1 });
      }
    });
  },

  async addExerciseToSession(sessionId: string, exercise: ExerciseItem): Promise<void> {
    const session = await db.workoutSessions.get(sessionId);
    if (!session) throw new Error('Sesi latihan tidak ditemukan.');
    const bodyWeightKgSnapshot =
      session.bodyWeightKgSnapshot !== undefined
        ? session.bodyWeightKgSnapshot
        : (await db.userProfileGoal.get('default'))?.currentWeightKg ?? null;
    const existingCount = await db.workoutSessionExercises
      .where('sessionId')
      .equals(sessionId)
      .count();
    const activeVar = exercise.variations.find((v) => v.id === exercise.activeVariationId);
    const sessExId = createId('sex');
    const sessEx: WorkoutSessionExercise = {
      id: sessExId,
      sessionId,
      exerciseId: exercise.id,
      exerciseNameSnapshot: exercise.name,
      loadTypeSnapshot: exercise.loadType,
      additionalWeightKgSnapshot: exercise.weightKg,
      variationNameSnapshot: activeVar?.name ?? null,
      targetSets: exercise.targetSets,
      targetReps: exercise.targetReps,
      sortOrder: existingCount,
      notes: exercise.notes,
    };

    const parsedReps = parseInt(exercise.targetReps, 10);
    const defaultReps = Number.isFinite(parsedReps) && parsedReps > 0 ? parsedReps : 10;
    const sets: WorkoutSet[] = Array.from({ length: exercise.targetSets }, (_, idx) => ({
      id: createId('set'),
      sessionExerciseId: sessExId,
      sessionId,
      setNumber: idx + 1,
      reps: defaultReps,
      weightKg: calculateEffectiveExerciseLoad(
        exercise.loadType,
        exercise.weightKg,
        bodyWeightKgSnapshot
      ),
      completed: false,
      restSeconds: 0,
      completedAt: null,
    }));

    await db.transaction('rw', [db.workoutSessionExercises, db.workoutSets], async () => {
      await db.workoutSessionExercises.put(sessEx);
      await db.workoutSets.bulkPut(sets);
    });
  },

  async completeWorkoutSession(params: {
    sessionId: string;
    durationSeconds: number;
    notes: string;
    rating?: number | null;
  }): Promise<void> {
    const nowIso = new Date().toISOString();

    await db.transaction(
      'rw',
      [
        db.workoutSessions,
        db.workoutSessionExercises,
        db.workoutSets,
        db.dailyExerciseLogs,
      ],
      async () => {
        const session = await db.workoutSessions.get(params.sessionId);
        if (!session) throw new Error('Sesi latihan tidak ditemukan.');

        const sessionSets = await db.workoutSets
          .where('sessionId')
          .equals(params.sessionId)
          .toArray();
        const completedSets = sessionSets.filter((s) => s.completed);
        const setsForVolume = completedSets.length > 0 ? completedSets : sessionSets;
        const totalVolumeKg = calculateSessionVolume(setsForVolume);

        const validRating =
          params.rating !== undefined && params.rating !== null && params.rating >= 1 && params.rating <= 5
            ? params.rating
            : null;

        await db.workoutSessions.update(params.sessionId, {
          status: 'completed',
          completedAt: nowIso,
          durationSeconds: Math.max(0, Math.round(params.durationSeconds)),
          totalVolumeKg,
          notes: params.notes.trim(),
          rating: validRating,
        });

        const sessionExercises = await db.workoutSessionExercises
          .where('sessionId')
          .equals(params.sessionId)
          .toArray();

        for (const sessEx of sessionExercises) {
          const exSets = sessionSets.filter((s) => s.sessionExerciseId === sessEx.id);
          const anyCompleted = exSets.some((s) => s.completed);
          if (anyCompleted || completedSets.length === 0) {
            const existingLogs = await db.dailyExerciseLogs
              .where('[dateKey+exerciseId]')
              .equals([session.dateKey, sessEx.exerciseId])
              .toArray();
            if (existingLogs.length > 1) {
              await db.dailyExerciseLogs.bulkDelete(existingLogs.slice(1).map((l) => l.id));
            }
            const log: DailyExerciseLog = {
              id: existingLogs[0]?.id ?? createId('dlog'),
              dateKey: session.dateKey,
              exerciseId: sessEx.exerciseId,
              splitId: session.splitId ?? '',
              variationName: sessEx.variationNameSnapshot,
              completed: true,
              completedAt: nowIso,
              notes: sessEx.notes,
            };
            await db.dailyExerciseLogs.put(log);
          }
        }
      }
    );
  },

  async resumeWorkoutSession(sessionId: string): Promise<void> {
    await db.transaction(
      'rw',
      [db.workoutSessions, db.workoutSessionExercises, db.dailyExerciseLogs],
      async () => {
        const session = await db.workoutSessions.get(sessionId);
        if (!session) throw new Error('Sesi latihan tidak ditemukan.');
        if (session.status === 'in_progress') return;

        const activeSession = await db.workoutSessions
          .where('status')
          .equals('in_progress')
          .first();
        if (activeSession) {
          throw new Error('Selesaikan atau batalkan sesi yang sedang berlangsung sebelum melanjutkan sesi ini.');
        }

        const finishedAt = session.completedAt;
        const resumedAt = new Date();
        const elapsedSeconds = Math.max(0, Math.round(session.durationSeconds));
        await db.workoutSessions.update(sessionId, {
          status: 'in_progress',
          startedAt: new Date(resumedAt.getTime() - elapsedSeconds * 1000).toISOString(),
          completedAt: null,
        });

        if (finishedAt) {
          const sessionExercises = await db.workoutSessionExercises
            .where('sessionId')
            .equals(sessionId)
            .toArray();
          for (const sessionExercise of sessionExercises) {
            const logs = await db.dailyExerciseLogs
              .where('[dateKey+exerciseId]')
              .equals([session.dateKey, sessionExercise.exerciseId])
              .toArray();
            const resumedSessionLogs = logs
              .filter((log) => log.completedAt === finishedAt)
              .map((log) => log.id);
            if (resumedSessionLogs.length > 0) {
              await db.dailyExerciseLogs.bulkDelete(resumedSessionLogs);
            }
          }
        }
      }
    );
  },

  async updateSessionRating(sessionId: string, rating: number | null): Promise<void> {
    if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
      throw new Error('Rating harus antara 1 sampai 5.');
    }
    await db.workoutSessions.update(sessionId, { rating });
  },

  async updateSessionNotes(sessionId: string, notes: string): Promise<void> {
    await db.workoutSessions.update(sessionId, { notes: notes.trim() });
  },

  async deleteWorkoutSession(sessionId: string): Promise<void> {
    await db.transaction(
      'rw',
      [db.workoutSessions, db.workoutSessionExercises, db.workoutSets],
      async () => {
        await db.workoutSets.where('sessionId').equals(sessionId).delete();
        await db.workoutSessionExercises.where('sessionId').equals(sessionId).delete();
        await db.workoutSessions.delete(sessionId);
      }
    );
  },
};
