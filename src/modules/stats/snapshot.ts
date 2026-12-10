/** snapshot.ts - Construye el Snapshot de logros a partir de datos ya cargados (puro). */
import type { Snapshot } from "./achievements";
import { dayKey } from "./days";
import type { FreeSummary } from "@/modules/freeExercise/freeXp";
import {
  computeStreak, trainingDays, volumeOf, maxSessionsInAnyWeek, maxExercisesInOneDay, type SetRow
} from "./aggregate";

export function buildSnapshot(
  sets: SetRow[], steps: Record<string, number>, sleepH: Record<string, number>,
  protein: Record<string, number>, proteinTarget: number | null, today: string,
  free?: FreeSummary
): Snapshot {
  const days = trainingDays(sets);
  // Ejercicios libres (tiempo/distancia/rondas): un día con ≥ 10 min cuenta como entrenado.
  if (free) for (const d of free.days) days.add(d);
  const setsByDay: Record<string, number> = {};
  const volumeByDay: Record<string, number> = {};
  const musclesTmp: Record<string, Set<string>> = {};
  for (const r of sets) {
    const k = dayKey(r.created_at);
    setsByDay[k] = (setsByDay[k] ?? 0) + 1;
    volumeByDay[k] = (volumeByDay[k] ?? 0) + volumeOf(r);
    if (r.primary_muscle) (musclesTmp[k] ??= new Set()).add(r.primary_muscle);
  }
  const musclesByDay: Record<string, string[]> = {};
  for (const k of Object.keys(musclesTmp)) musclesByDay[k] = Array.from(musclesTmp[k]);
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
    steps, sleepH, protein, proteinTarget, setsByDay, musclesByDay, volumeByDay,
    freeXp: free?.xpTotal ?? 0,
    freeMinutesByDay: free?.minutesByDay,
    freeByAttr: free?.xpByAttr
  };
}
