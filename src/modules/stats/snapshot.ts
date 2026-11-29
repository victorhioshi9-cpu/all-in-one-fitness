/** snapshot.ts - Construye el Snapshot de logros a partir de datos ya cargados (puro). */
import type { Snapshot } from "./achievements";
import {
  computeStreak, trainingDays, volumeOf, maxSessionsInAnyWeek, maxExercisesInOneDay, type SetRow
} from "./aggregate";

export function buildSnapshot(
  sets: SetRow[], steps: Record<string, number>, sleepH: Record<string, number>,
  protein: Record<string, number>, proteinTarget: number | null, today: string
): Snapshot {
  const days = trainingDays(sets);
  return {
    today,
    trainingDays: days,
    streak: computeStreak(days, today),
    totalVolume: Math.round(sets.reduce((a, s) => a + volumeOf(s), 0)),
    totalSets: sets.length,
    distinctExercises: new Set(sets.map((s) => s.exercise_id)).size,
    maxExercisesInOneDay: maxExercisesInOneDay(sets),
    maxSessionsInWeek: maxSessionsInAnyWeek(sets),
    has1rm: sets.some((s) => (s.est_1rm_kg ?? 0) > 0),
    best1rm: Math.max(0, ...sets.map((s) => s.est_1rm_kg ?? 0)),
    steps, sleepH, protein, proteinTarget
  };
}
