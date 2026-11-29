/**
 * aggregate.ts - Agregaciones PURAS (sin base de datos ni React) sobre series,
 * rachas y comparativas. La lectura de datos está en statsRepo.ts.
 */
import { addDays, dayKey, dayDiff, lastNDays, weekStart } from "./days";
import { parseMuscleText, type MuscleId } from "@/modules/muscles/muscles";

export interface SetRow {
  created_at: number;
  weight_kg: number;
  reps: number;
  volume_kg: number | null;
  est_1rm_kg: number | null;
  exercise_id: string;
  primary_muscle: string | null;
  workout_id: string;
}

export const volumeOf = (s: SetRow): number => s.volume_kg ?? s.weight_kg * s.reps;

export function trainingDays(sets: SetRow[]): Set<string> {
  const out = new Set<string>();
  for (const s of sets) out.add(dayKey(s.created_at));
  return out;
}

// ---------------------------------------------------------------------------
// Rachas
// ---------------------------------------------------------------------------
export interface Streak { current: number; best: number }

/**
 * Racha actual: días consecutivos entrenando que llegan a hoy (o a ayer: hoy aún
 * puede entrenar). Mejor racha: la más larga de todo el historial.
 */
export function computeStreak(days: Set<string>, today: string): Streak {
  let current = 0;
  let cur = days.has(today) ? today : addDays(today, -1);
  while (days.has(cur)) { current++; cur = addDays(cur, -1); }

  const sorted = Array.from(days).sort();
  let best = 0, run = 0, prev: string | null = null;
  for (const k of sorted) {
    run = prev && dayDiff(prev, k) === 1 ? run + 1 : 1;
    if (run > best) best = run;
    prev = k;
  }
  return { current, best: Math.max(best, current) };
}

/** Racha más larga de días consecutivos que cumplen `ok`. */
export function longestRun(keys: string[], ok: (k: string) => boolean): number {
  let best = 0, run = 0;
  for (const k of keys) { run = ok(k) ? run + 1 : 0; if (run > best) best = run; }
  return best;
}

// ---------------------------------------------------------------------------
// Series
// ---------------------------------------------------------------------------
export function dailyVolume(sets: SetRow[], keys: string[]): number[] {
  const map = new Map<string, number>();
  for (const s of sets) {
    const k = dayKey(s.created_at);
    map.set(k, (map.get(k) ?? 0) + volumeOf(s));
  }
  return keys.map((k) => Math.round(map.get(k) ?? 0));
}

/** Volumen (kg) por músculo; el volumen de un ejercicio se reparte entre sus músculos principales. */
export function muscleVolume(sets: SetRow[], startKey: string, endKey: string): Partial<Record<MuscleId, number>> {
  const out: Partial<Record<MuscleId, number>> = {};
  for (const s of sets) {
    const k = dayKey(s.created_at);
    if (k < startKey || k > endKey) continue;
    const ms = parseMuscleText(s.primary_muscle).muscles;
    if (ms.length === 0) continue;
    const share = volumeOf(s) / ms.length;
    for (const m of ms) out[m] = (out[m] ?? 0) + share;
  }
  for (const m of Object.keys(out) as MuscleId[]) out[m] = Math.round(out[m]!);
  return out;
}

export interface WeekBucket { start: string; sessions: number; volume: number; sets: number }

/** `weeks` semanas (lunes→domingo) terminando en la semana de `today`. */
export function weeklyBuckets(sets: SetRow[], weeks: number, today: string): WeekBucket[] {
  const w0 = weekStart(today);
  const starts = Array.from({ length: weeks }, (_, i) => addDays(w0, -7 * (weeks - 1 - i)));
  const idx = new Map(starts.map((s, i) => [s, i]));
  const buckets: (WeekBucket & { days: Set<string> })[] = starts.map((start) => ({ start, sessions: 0, volume: 0, sets: 0, days: new Set() }));
  for (const s of sets) {
    const k = dayKey(s.created_at);
    const i = idx.get(weekStart(k));
    if (i === undefined) continue;
    buckets[i].volume += volumeOf(s);
    buckets[i].sets += 1;
    buckets[i].days.add(k);
  }
  return buckets.map(({ days, ...b }) => ({ ...b, sessions: days.size, volume: Math.round(b.volume) }));
}

// ---------------------------------------------------------------------------
// Periodos y comparativas
// ---------------------------------------------------------------------------
export interface PeriodStats {
  startKey: string; endKey: string; days: number;
  sessions: number; volume: number; sets: number;
  avgSteps: number | null; stepsDays: number;
  avgSleepH: number | null; sleepDays: number;
  avgProtein: number | null;
  weightStart: number | null; weightEnd: number | null;
}

export interface SeriesInput {
  sets: SetRow[];
  steps: Record<string, number>;
  sleepH: Record<string, number>;
  protein: Record<string, number>;
  weight: { day: string; kg: number }[];
}

const avg = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function periodStats(inp: SeriesInput, startKey: string, endKey: string): PeriodStats {
  const keys: string[] = [];
  for (let k = startKey; k <= endKey; k = addDays(k, 1)) keys.push(k);
  const inRange = inp.sets.filter((s) => { const k = dayKey(s.created_at); return k >= startKey && k <= endKey; });
  const stepVals = keys.map((k) => inp.steps[k]).filter((v): v is number => v !== undefined && v > 0);
  const sleepVals = keys.map((k) => inp.sleepH[k]).filter((v): v is number => v !== undefined && v > 0);
  const protVals = keys.map((k) => inp.protein[k]).filter((v): v is number => v !== undefined && v > 0);
  const w = inp.weight.filter((p) => p.day >= startKey && p.day <= endKey).sort((a, b) => (a.day < b.day ? -1 : 1));
  return {
    startKey, endKey, days: keys.length,
    sessions: trainingDays(inRange).size,
    volume: Math.round(inRange.reduce((a, s) => a + volumeOf(s), 0)),
    sets: inRange.length,
    avgSteps: avg(stepVals) === null ? null : Math.round(avg(stepVals)!), stepsDays: stepVals.length,
    avgSleepH: avg(sleepVals), sleepDays: sleepVals.length,
    avgProtein: avg(protVals) === null ? null : Math.round(avg(protVals)!),
    weightStart: w.length ? w[0].kg : null, weightEnd: w.length ? w[w.length - 1].kg : null
  };
}

/** Delta porcentual seguro (null si no hay base de comparación). */
export function pctDelta(cur: number | null, prev: number | null): number | null {
  if (cur === null || prev === null || prev === 0) return null;
  return ((cur - prev) / prev) * 100;
}

/** Último valor de peso en o antes de `key` (para "hace 30 días vs hoy"). */
export function weightNear(weight: { day: string; kg: number }[], key: string, toleranceDays = 10): number | null {
  let best: { day: string; kg: number } | null = null;
  for (const p of weight) {
    const diff = dayDiff(p.day, key);
    if (Math.abs(diff) <= toleranceDays && (!best || Math.abs(dayDiff(best.day, key)) > Math.abs(diff))) best = p;
  }
  return best ? best.kg : null;
}

export { lastNDays };

// ---------------------------------------------------------------------------
// Máximos históricos y snapshot para logros
// ---------------------------------------------------------------------------
export function maxSessionsInAnyWeek(sets: SetRow[]): number {
  const perWeek = new Map<string, Set<string>>();
  for (const s of sets) {
    const k = dayKey(s.created_at);
    const w = weekStart(k);
    if (!perWeek.has(w)) perWeek.set(w, new Set());
    perWeek.get(w)!.add(k);
  }
  let best = 0;
  perWeek.forEach((d) => { if (d.size > best) best = d.size; });
  return best;
}

export function maxExercisesInOneDay(sets: SetRow[]): number {
  const perDay = new Map<string, Set<string>>();
  for (const s of sets) {
    const k = dayKey(s.created_at);
    if (!perDay.has(k)) perDay.set(k, new Set());
    perDay.get(k)!.add(s.exercise_id);
  }
  let best = 0;
  perDay.forEach((d) => { if (d.size > best) best = d.size; });
  return best;
}
