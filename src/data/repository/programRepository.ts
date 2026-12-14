import { compareDateKeys, getDateKeysBetween, getIsoDayOfWeek, todayDateKey } from '../../core/dateKey';
import { createId } from '../../core/utils';
import type {
  DateScheduleOverride,
  DayOfWeek,
  ExerciseItem,
  ExerciseLoadType,
  ExerciseVariation,
  SplitColor,
  WeeklyDayRule,
  WorkoutSplit,
} from '../../core/types';
import { db } from '../database/database';

export const programRepository = {
  async createSplit(input: { name: string; color: SplitColor; description: string }): Promise<WorkoutSplit> {
    const now = new Date().toISOString();
    const existing = await db.workoutSplits.toArray();
    const split: WorkoutSplit = {
      id: createId('split'),
      name: input.name.trim(),
      color: input.color,
      description: input.description.trim(),
      sortOrder: existing.length,
      createdAt: now,
      updatedAt: now,
    };
    await db.workoutSplits.put(split);
    return split;
  },

  async updateSplit(
    splitId: string,
    patch: Partial<Pick<WorkoutSplit, 'name' | 'color' | 'description' | 'sortOrder'>>
  ): Promise<void> {
    const existing = await db.workoutSplits.get(splitId);
    if (!existing) throw new Error('Program latihan tidak ditemukan.');
    await db.workoutSplits.update(splitId, {
      ...patch,
      name: patch.name !== undefined ? patch.name.trim() : existing.name,
      description: patch.description !== undefined ? patch.description.trim() : existing.description,
      updatedAt: new Date().toISOString(),
    });
  },

  async deleteSplit(splitId: string): Promise<void> {
    await db.transaction(
      'rw',
      [
        db.workoutSplits,
        db.exerciseItems,
        db.weeklyDayRules,
        db.dailyExerciseLogs,
        db.workoutSessions,
      ],
      async () => {
        const split = await db.workoutSplits.get(splitId);
        if (!split) return;

        const exercises = await db.exerciseItems.where('splitId').equals(splitId).toArray();
        for (const ex of exercises) {
          const logCount = await db.dailyExerciseLogs.where('exerciseId').equals(ex.id).count();
          if (logCount > 0) {
            await db.exerciseItems.update(ex.id, {
              isArchived: true,
              updatedAt: new Date().toISOString(),
            });
          } else {
            await db.exerciseItems.delete(ex.id);
          }
        }

        const rules = await db.weeklyDayRules.where('splitId').equals(splitId).toArray();
        const now = new Date().toISOString();
        for (const rule of rules) {
          await db.weeklyDayRules.update(rule.dayOfWeek, {
            splitId: null,
            isRestDay: false,
            updatedAt: now,
          });
        }

        await db.workoutSplits.delete(splitId);
      }
    );
  },

  async createExercise(input: {
    splitId: string;
    name: string;
    targetSets: number;
    targetReps: string;
    weightKg: number;
    loadType: ExerciseLoadType;
    notes: string;
    initialVariationName?: string;
  }): Promise<ExerciseItem> {
    const now = new Date().toISOString();
    const siblingCount = await db.exerciseItems
      .where('splitId')
      .equals(input.splitId)
      .filter((e) => !e.isArchived)
      .count();

    const variations: ExerciseVariation[] = [];
    let activeVariationId: string | null = null;
    if (input.initialVariationName?.trim()) {
      const vId = createId('var');
      variations.push({ id: vId, name: input.initialVariationName.trim() });
      activeVariationId = vId;
    }

    const exercise: ExerciseItem = {
      id: createId('ex'),
      splitId: input.splitId,
      name: input.name.trim(),
      targetSets: input.targetSets,
      targetReps: input.targetReps.trim(),
      weightKg: input.weightKg,
      loadType: input.loadType,
      variations,
      activeVariationId,
      notes: input.notes.trim(),
      sortOrder: siblingCount,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
    await db.exerciseItems.put(exercise);
    return exercise;
  },

  async updateExercise(
    exerciseId: string,
    patch: Partial<
      Pick<
        ExerciseItem,
        'name' | 'targetSets' | 'targetReps' | 'weightKg' | 'loadType' | 'notes' | 'variations' | 'activeVariationId' | 'sortOrder'
      >
    >
  ): Promise<void> {
    const existing = await db.exerciseItems.get(exerciseId);
    if (!existing) throw new Error('Gerakan latihan tidak ditemukan.');
    await db.exerciseItems.update(exerciseId, {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  },

  async deleteExercise(exerciseId: string): Promise<void> {
    await db.transaction(
      'rw',
      [db.exerciseItems, db.dailyExerciseLogs, db.workoutSessionExercises],
      async () => {
        const logCount = await db.dailyExerciseLogs.where('exerciseId').equals(exerciseId).count();
        const sessionRefCount = await db.workoutSessionExercises
          .where('exerciseId')
          .equals(exerciseId)
          .count();

        if (logCount > 0 || sessionRefCount > 0) {
          await db.exerciseItems.update(exerciseId, {
            isArchived: true,
            updatedAt: new Date().toISOString(),
          });
        } else {
          await db.exerciseItems.delete(exerciseId);
        }
      }
    );
  },

  async reorderExercise(splitId: string, exerciseId: string, direction: 'up' | 'down'): Promise<void> {
    const list = (
      await db.exerciseItems
        .where('splitId')
        .equals(splitId)
        .filter((e) => !e.isArchived)
        .toArray()
    ).sort((a, b) => a.sortOrder - b.sortOrder);

    const idx = list.findIndex((e) => e.id === exerciseId);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= list.length) return;

    const swapped = [...list];
    const [item] = swapped.splice(idx, 1);
    swapped.splice(targetIdx, 0, item);

    const now = new Date().toISOString();
    await db.transaction('rw', db.exerciseItems, async () => {
      for (let i = 0; i < swapped.length; i++) {
        await db.exerciseItems.update(swapped[i].id, { sortOrder: i, updatedAt: now });
      }
    });
  },

  async addVariation(exerciseId: string, variationName: string): Promise<void> {
    const ex = await db.exerciseItems.get(exerciseId);
    if (!ex) throw new Error('Gerakan latihan tidak ditemukan.');
    const trimmed = variationName.trim();
    if (!trimmed) throw new Error('Nama variasi wajib diisi.');
    const newVar: ExerciseVariation = { id: createId('var'), name: trimmed };
    const variations = [...ex.variations, newVar];
    await db.exerciseItems.update(exerciseId, {
      variations,
      activeVariationId: ex.activeVariationId ?? newVar.id,
      updatedAt: new Date().toISOString(),
    });
  },

  async setActiveVariation(exerciseId: string, variationId: string | null): Promise<void> {
    await db.exerciseItems.update(exerciseId, {
      activeVariationId: variationId,
      updatedAt: new Date().toISOString(),
    });
  },

  async deleteVariation(exerciseId: string, variationId: string): Promise<void> {
    const ex = await db.exerciseItems.get(exerciseId);
    if (!ex) return;
    const nextVariations = ex.variations.filter((v) => v.id !== variationId);
    const nextActive =
      ex.activeVariationId === variationId ? nextVariations[0]?.id ?? null : ex.activeVariationId;
    await db.exerciseItems.update(exerciseId, {
      variations: nextVariations,
      activeVariationId: nextActive,
      updatedAt: new Date().toISOString(),
    });
  },

  async updateWeeklyDayRule(
    dayOfWeek: DayOfWeek,
    mode: 'split' | 'rest' | 'unscheduled',
    splitId: string | null
  ): Promise<void> {
    const todayKey = todayDateKey();
    const nowIso = new Date().toISOString();

    await db.transaction(
      'rw',
      [
        db.weeklyDayRules,
        db.dateScheduleOverrides,
        db.userProfileGoal,
        db.workoutSplits,
        db.exerciseItems,
      ],
      async () => {
        const previousRule = await db.weeklyDayRules.get(dayOfWeek);
        const profile = await db.userProfileGoal.get('default');
        const startKey = profile?.trackingStartDate ?? todayKey;

        if (previousRule && compareDateKeys(startKey, todayKey) < 0) {
          const pastKeys = getDateKeysBetween(startKey, todayKey).filter(
            (k) => k < todayKey && getIsoDayOfWeek(k) === dayOfWeek
          );

          if (pastKeys.length > 0) {
            const existingOverrides = await db.dateScheduleOverrides.toArray();
            const overrideSet = new Set(existingOverrides.map((o) => o.dateKey));
            const prevSplit = previousRule.splitId
              ? await db.workoutSplits.get(previousRule.splitId)
              : undefined;
            const prevExIds = previousRule.splitId
              ? (
                  await db.exerciseItems
                    .where('splitId')
                    .equals(previousRule.splitId)
                    .filter((e) => !e.isArchived)
                    .toArray()
                ).map((e) => e.id)
              : [];

            const snapshots: DateScheduleOverride[] = [];
            for (const pastKey of pastKeys) {
              if (overrideSet.has(pastKey)) continue;
              snapshots.push({
                dateKey: pastKey,
                splitId: previousRule.isRestDay ? null : previousRule.splitId,
                isRestDay: previousRule.isRestDay,
                note: '',
                splitNameSnapshot: prevSplit?.name,
                expectedExerciseIdsSnapshot: prevExIds,
                updatedAt: nowIso,
              });
            }
            if (snapshots.length > 0) {
              await db.dateScheduleOverrides.bulkPut(snapshots);
            }
          }
        }

        await db.weeklyDayRules.put({
          dayOfWeek,
          splitId: mode === 'split' ? splitId : null,
          isRestDay: mode === 'rest',
          updatedAt: nowIso,
        });
      }
    );
  },

  async upsertDateOverride(input: {
    dateKey: string;
    mode: 'split' | 'rest' | 'unscheduled';
    splitId: string | null;
    note: string;
  }): Promise<void> {
    const nowIso = new Date().toISOString();
    let splitNameSnapshot: string | undefined;
    let expectedExerciseIdsSnapshot: string[] | undefined;

    if (input.mode === 'split' && input.splitId) {
      const split = await db.workoutSplits.get(input.splitId);
      splitNameSnapshot = split?.name;
      const exs = await db.exerciseItems
        .where('splitId')
        .equals(input.splitId)
        .filter((e) => !e.isArchived)
        .toArray();
      expectedExerciseIdsSnapshot = exs.map((e) => e.id);
    }

    await db.dateScheduleOverrides.put({
      dateKey: input.dateKey,
      splitId: input.mode === 'split' ? input.splitId : null,
      isRestDay: input.mode === 'rest',
      note: input.note.trim(),
      splitNameSnapshot,
      expectedExerciseIdsSnapshot,
      updatedAt: nowIso,
    });
  },

  async deleteDateOverride(dateKey: string): Promise<void> {
    await db.dateScheduleOverrides.delete(dateKey);
  },
};
