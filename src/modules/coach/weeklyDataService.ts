/**
 * weeklyDataService.ts — lee de SQLite y Health Connect lo necesario para el coach semanal.
 * Todo está protegido con try/catch: si falta algún dato (p. ej. sin permisos de HC) se sigue con el resto.
 */
import { openDatabase, queryAsync } from "@/modules/persistence/db";
import { toLocalISO } from "@/modules/intelligence/dateUtils";
import { readStepsForDay } from "@/modules/health/readers/stepsReader";
import { readSleepForDay } from "@/modules/health/readers/sleepReader";
import { readWeightHistory } from "@/modules/health/readers/bodyCompositionReader";
import type { WeeklyData, DayData } from "./weeklyReport";
import type { WeightPoint, IntakeDay } from "./adaptiveCoach";

/** Consulta tipada que devuelve [] si falla (p. ej. tabla aún vacía). */
async function safeQuery<T>(sql: string, params: any[]): Promise<T[]> {
  try {
    const db = await openDatabase();
    return await queryAsync<T>(db, sql, params);
  } catch {
    return [];
  }
}

const dayISO = (daysAgo: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return toLocalISO(d);
};

export interface LoadedWeekly {
  days: DayData[];
  workouts: WeeklyData["workouts"];
  prs: number;
  weightPoints: WeightPoint[];
  intake14: IntakeDay[];
}

export async function loadWeekly(): Promise<LoadedWeekly> {
  const startMs = Date.now() - 7 * 86_400_000;
  const from14 = dayISO(13);

  // ----- comidas y agua (14 días: 7 para el informe, 14 para el coach de calorías) -----
  const nut = await safeQuery<{ day: string; k: number; p: number }>(
    "SELECT day, SUM(kcal) AS k, SUM(protein_g) AS p FROM nutrition_logs WHERE day >= ? GROUP BY day", [from14]
  );
  const water = await safeQuery<{ day: string; ml: number }>(
    "SELECT day, SUM(ml) AS ml FROM hydration_logs WHERE day >= ? GROUP BY day", [from14]
  );
  const nutBy = new Map(nut.map((r) => [r.day, r]));
  const waterBy = new Map(water.map((r) => [r.day, r.ml]));

  // ----- Health Connect: pasos y sueño por día (7 días) -----
  const days: DayData[] = [];
  for (let i = 6; i >= 0; i--) {
    const day = dayISO(i);
    const [steps, sleep] = await Promise.all([
      readStepsForDay(day).catch(() => null),
      readSleepForDay(day).catch(() => null)
    ]);
    const n = nutBy.get(day);
    const sleepMs = sleep && typeof (sleep as any).asleepMs === "number" && !isNaN((sleep as any).asleepMs) ? (sleep as any).asleepMs : null;
    days.push({
      day,
      dow: new Date(day + "T12:00:00").getDay(),
      kcal: n ? n.k : null,
      protein: n ? n.p : null,
      waterMl: waterBy.get(day) ?? 0,
      steps: steps ? Math.round(steps.value) : null,
      sleepH: sleepMs !== null ? sleepMs / 3_600_000 : null
    });
  }

  // ----- entrenos -----
  // Se cuentan sesiones "completed" Y "in_progress" que tengan al menos una serie:
  // la sesión de hoy queda "en curso" hasta 3 h después de la última serie y antes
  // no se contaba (el informe decía que habías entrenado una sesión menos).
  // El volumen ya se acumula serie a serie en workouts.total_volume_kg.
  const w = await safeQuery<{ c: number; v: number }>(
    `SELECT COUNT(*) AS c, COALESCE(SUM(total_volume_kg),0) AS v FROM workouts w
      WHERE w.status IN ('completed','in_progress') AND w.started_at >= ?
        AND EXISTS (SELECT 1 FROM sets s WHERE s.workout_id = w.id)`, [startMs]
  );
  const sets = await safeQuery<{ c: number }>(
    "SELECT COUNT(*) AS c FROM sets s JOIN workouts w ON s.workout_id = w.id WHERE w.status IN ('completed','in_progress') AND w.started_at >= ?", [startMs]
  );
  const prs = await safeQuery<{ c: number }>(
    "SELECT COUNT(*) AS c FROM personal_records WHERE achieved_at >= ?", [startMs]
  );

  // ----- peso: báscula (HC) + registros manuales, un punto por día -----
  const raw: WeightPoint[] = [];
  try {
    for (const h of await readWeightHistory(30)) raw.push({ t: h.measuredAt, kg: h.weightKg });
  } catch { /* sin HC */ }
  const rows = await safeQuery<{ weight_kg: number; measured_at: number }>(
    "SELECT weight_kg, measured_at FROM body_metrics WHERE weight_kg IS NOT NULL AND measured_at >= ?", [Date.now() - 30 * 86_400_000]
  );
  for (const r of rows) raw.push({ t: r.measured_at, kg: r.weight_kg });
  const byDay = new Map<string, WeightPoint[]>();
  for (const p of raw) {
    const k = toLocalISO(new Date(p.t));
    byDay.set(k, [...(byDay.get(k) ?? []), p]);
  }
  const weightPoints: WeightPoint[] = [...byDay.values()].map((ps) => ({
    t: ps[0].t, kg: ps.reduce((a, b) => a + b.kg, 0) / ps.length
  }));

  const intake14: IntakeDay[] = [];
  for (let i = 13; i >= 0; i--) {
    const day = dayISO(i);
    intake14.push({ day, kcal: nutBy.get(day)?.k ?? 0 });
  }

  return { days, workouts: { count: w[0]?.c ?? 0, sets: sets[0]?.c ?? 0, volumeKg: w[0]?.v ?? 0 }, prs: prs[0]?.c ?? 0, weightPoints, intake14 };
}
