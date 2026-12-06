/**
 * statsRepo.ts - Lectura de datos reales para las estadísticas.
 *   - SQLite: series (entrenos), nutrición, peso manual.
 *   - Health Connect: pasos, sueño, peso de báscula (con caché local: los días
 *     pasados no cambian, así que no se vuelven a leer).
 * Carga en 2 fases: primero SQLite (rápido) y luego Health Connect (más lento).
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { openDatabase, queryAsync } from "@/modules/persistence/db";
import { readStepsForDay } from "@/modules/health/readers/stepsReader";
import { readSleepForDay } from "@/modules/health/readers/sleepReader";
import { readBodyCompositionForDay } from "@/modules/health/readers/bodyCompositionReader";
import { useSettingsStore } from "@/store/settingsStore";
import { dayKey, lastNDays, todayKey, addDays } from "./days";
import { buildSnapshot } from "./snapshot";
import { computeStreak, weeklyBuckets, trainingDays, type SeriesInput, type SetRow, type WeekBucket, type Streak } from "./aggregate";
import type { Snapshot } from "./achievements";
import { loadFreeStatRows } from "@/modules/freeExercise/freeStatsQuery";
import { summarizeFree, type FreeSummary } from "@/modules/freeExercise/freeXp";

const CACHE_KEY = "aio_stats_cache_v1";
const ACH_KEY = "aio_achievements_v1";
const HC_DAYS = 60;      // ventana de Health Connect (permite "30 días vs 30 días anteriores")

export interface StatsBundle {
  today: string;
  sets: SetRow[];
  input: SeriesInput;
  snapshot: Snapshot;
  streak: Streak;
  weekly: WeekBucket[];     // últimas 8 semanas
  healthLoaded: boolean;
}

interface HcCache { steps: Record<string, number>; sleep: Record<string, number>; weight: Record<string, number> }

async function loadCache(): Promise<HcCache> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (raw) return { steps: {}, sleep: {}, weight: {}, ...JSON.parse(raw) };
  } catch { /* ignorar */ }
  return { steps: {}, sleep: {}, weight: {} };
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const idx = i++; out[idx] = await fn(items[idx]); }
  });
  await Promise.all(workers);
  return out;
}

/** Positivos = dato; -1 = "sin dato" (definitivo solo para días de hace más de 3 días). */
const positives = (m: Record<string, number>): Record<string, number> => {
  const o: Record<string, number> = {};
  for (const k of Object.keys(m)) if (m[k] > 0) o[k] = m[k];
  return o;
};

async function fillHealth(cache: HcCache, keys: string[], today: string): Promise<void> {
  const recentFrom = addDays(today, -3);
  const need = (m: Record<string, number>, k: string) => m[k] === undefined || k >= recentFrom;
  const store = (m: Record<string, number>, k: string, v: number | null | undefined) => {
    m[k] = v && v > 0 ? v : -1;
  };
  await mapLimit(keys.filter((k) => need(cache.steps, k)), 4, async (k) => {
    try { store(cache.steps, k, (await readStepsForDay(k))?.value); } catch { /* HC no disponible */ }
  });
  await mapLimit(keys.filter((k) => need(cache.sleep, k)), 4, async (k) => {
    try { const s = await readSleepForDay(k); store(cache.sleep, k, s ? s.asleepMs / 3600000 : null); } catch { /* ignorar */ }
  });
  await mapLimit(keys.filter((k) => need(cache.weight, k)), 4, async (k) => {
    try { store(cache.weight, k, (await readBodyCompositionForDay(k))?.weightKg); } catch { /* ignorar */ }
  });
}

async function loadDbData(daysBack: number) {
  const db = await openDatabase();
  const sets = await queryAsync<SetRow>(
    db,
    `SELECT s.created_at, s.weight_kg, s.reps, s.volume_kg, s.est_1rm_kg, s.exercise_id,
            e.primary_muscle, s.workout_id
     FROM sets s LEFT JOIN exercises e ON e.id = s.exercise_id
     ORDER BY s.created_at ASC`
  );
  const since = Date.now() - daysBack * 86400000;
  const nutri = await queryAsync<{ day: string; p: number }>(
    db, `SELECT day, SUM(protein_g) as p FROM nutrition_logs WHERE logged_at >= ? GROUP BY day`, [since]
  );
  const wRows = await queryAsync<{ weight_kg: number; measured_at: number }>(
    db, `SELECT weight_kg, measured_at FROM body_metrics WHERE weight_kg IS NOT NULL AND measured_at >= ? ORDER BY measured_at ASC`, [since]
  );
  const protein: Record<string, number> = {};
  for (const r of nutri) if (r.p > 0) protein[r.day] = Math.round(r.p);
  const weightDb: Record<string, number> = {};
  for (const r of wRows) weightDb[dayKey(r.measured_at)] = r.weight_kg;
  // Ejercicios libres sin series: suman XP y días entrenados (la fuerza ya cuenta por `sets`).
  const freeRows = await loadFreeStatRows();
  const free = summarizeFree(freeRows.map((r) => ({
    day: dayKey(r.performed_at), metric: r.metric, minutes: r.minutes, distanceKm: r.distance_km,
    rounds: r.rounds, effort: r.effort, rpe: r.rpe, attribute: r.attribute
  })));
  return { sets, protein, weightDb, free };
}

function assemble(
  today: string, sets: SetRow[], protein: Record<string, number>,
  steps: Record<string, number>, sleepH: Record<string, number>,
  weightMap: Record<string, number>, healthLoaded: boolean,
  free?: FreeSummary
): StatsBundle {
  const st = useSettingsStore.getState();
  const weight = Object.keys(weightMap).sort().map((day) => ({ day, kg: weightMap[day] }));
  // Si no hay ninguna medición, usa el peso del perfil como único punto.
  if (weight.length === 0 && st.weightKg) weight.push({ day: today, kg: st.weightKg });
  const snapshot = buildSnapshot(sets, steps, sleepH, protein, st.targetProteinG ?? null, today, free);
  return {
    today, sets,
    input: { sets, steps, sleepH, protein, weight },
    snapshot,
    streak: snapshot.streak,
    weekly: weeklyBuckets(sets, 8, today),
    healthLoaded
  };
}

let memo: { at: number; bundle: StatsBundle } | null = null;

/** Descarta la caché de 45 s (p. ej. tras registrar un ejercicio libre) para ver el XP al instante. */
export function invalidateStatsCache(): void { memo = null; }
let inflight: Promise<StatsBundle> | null = null;

/** Carga estadísticas. `onPartial` recibe el resultado de SQLite antes de que termine Health Connect. */
export async function loadStats(onPartial?: (b: StatsBundle) => void, force = false): Promise<StatsBundle> {
  if (!force && memo && Date.now() - memo.at < 45_000) return memo.bundle;
  if (inflight) return inflight;
  inflight = (async () => {
    const today = todayKey();
    const { sets, protein, weightDb, free } = await loadDbData(400);
    const cache = await loadCache();
    // Fase 1: lo que ya hay en caché + SQLite
    const wMap = { ...positives(cache.weight), ...weightDb };
    const first = assemble(today, sets, protein, positives(cache.steps), positives(cache.sleep), wMap, false, free);
    onPartial?.(first);
    // Fase 2: Health Connect
    await fillHealth(cache, lastNDays(today, HC_DAYS), today);
    try { await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch { /* ignorar */ }
    const final = assemble(today, sets, protein, positives(cache.steps), positives(cache.sleep), { ...positives(cache.weight), ...weightDb }, true, free);
    memo = { at: Date.now(), bundle: final };
    return final;
  })().finally(() => { inflight = null; });
  return inflight;
}

export { trainingDays, computeStreak };

// ---------------------------------------------------------------------------
// Logros desbloqueados (id → fecha)
// ---------------------------------------------------------------------------
export async function loadUnlocked(): Promise<Record<string, number>> {
  try { const raw = await AsyncStorage.getItem(ACH_KEY); return raw ? JSON.parse(raw) : {}; } catch { return {}; }
}
export async function saveUnlocked(m: Record<string, number>): Promise<void> {
  try { await AsyncStorage.setItem(ACH_KEY, JSON.stringify(m)); } catch { /* ignorar */ }
}
