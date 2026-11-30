/**
 * measurementsRepo.ts - Guarda/lee medidas corporales en la tabla body_metrics
 * (SQLite local). El trigger existente las encola para la sincronización.
 */
import { openDatabase, queryAsync, execAsync } from "@/modules/persistence/db";
import type { Measures, MeasureKey } from "./bodyCalc";

export const MEASURE_KEYS: MeasureKey[] = [
  "weight_kg", "neck_cm", "shoulders_cm", "chest_cm", "waist_cm",
  "hip_cm", "arm_cm", "forearm_cm", "thigh_cm", "calf_cm"
];

const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

export function newMetricId(): string {
  return `bm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Inserta una fila con las medidas indicadas. Devuelve el id, o null si no había nada que guardar. */
export async function saveMeasurements(
  m: Measures, extra?: { bodyFatPct?: number | null; notes?: string; source?: string }
): Promise<string | null> {
  const keys = MEASURE_KEYS.filter((k) => isNum(m[k]));
  const bf = isNum(extra?.bodyFatPct) ? (extra!.bodyFatPct as number) : null;
  if (keys.length === 0 && bf === null) return null;

  const db = await openDatabase();
  const now = Date.now();
  const id = newMetricId();
  const cols = ["id", ...keys, ...(bf !== null ? ["body_fat_pct"] : []),
    "notes", "source", "measured_at", "created_at", "updated_at"];
  const vals: any[] = [id, ...keys.map((k) => m[k] as number), ...(bf !== null ? [bf] : []),
    extra?.notes ?? null, extra?.source ?? "manual", now, now, now];
  await execAsync(
    db,
    `INSERT INTO body_metrics (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`,
    vals
  );
  return id;
}

/** Último valor guardado de cada medida (para precargar el formulario). */
export async function loadLatestMeasures(): Promise<Measures> {
  const db = await openDatabase();
  const rows = await queryAsync<any>(
    db, `SELECT ${MEASURE_KEYS.join(", ")}, measured_at FROM body_metrics ORDER BY measured_at DESC LIMIT 80`
  );
  const out: Measures = {};
  for (const r of rows) {
    for (const k of MEASURE_KEYS) {
      if (out[k] === undefined && isNum(r[k])) out[k] = r[k];
    }
  }
  return out;
}

export interface MeasureRow extends Measures { id: string; measured_at: number; body_fat_pct: number | null }

/** Historial reciente que tenga al menos una medida de contorno. */
export async function loadMeasureHistory(limit = 8): Promise<MeasureRow[]> {
  const db = await openDatabase();
  const circ = MEASURE_KEYS.filter((k) => k !== "weight_kg").map((k) => `${k} IS NOT NULL`).join(" OR ");
  return queryAsync<MeasureRow>(
    db,
    `SELECT id, ${MEASURE_KEYS.join(", ")}, body_fat_pct, measured_at
     FROM body_metrics WHERE ${circ} ORDER BY measured_at DESC LIMIT ?`,
    [limit]
  );
}
