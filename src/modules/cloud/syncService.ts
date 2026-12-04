/**
 * syncService.ts
 * ----------------------------------------------------------------------------
 * Drena `sync_queue` (SQLite local) hacia Supabase (subida).
 *
 * v0.9 - ARREGLOS (verificados contra el esquema SQLite real):
 *  1) Antes se hacía SELECT de columnas que NO existen en SQLite (device_id,
 *     bone_mass_kg, water_mass_kg, created_at en rep_events/personal_records):
 *     la consulta fallaba y no se subía nada. Ahora solo se leen columnas locales
 *     y device_id se añade al subir.
 *  2) sets/personal_records tienen clave foránea a `exercises` en la nube, pero
 *     exercises nunca se subía -> rechazo por FK. Ahora se suben antes los
 *     ejercicios referenciados.
 *  3) Las filas encoladas de tablas que este servicio no sube (routines, foods...)
 *     se quedaban pendientes para siempre, y el worker reintentaba cada 5 s sin parar.
 *     Ahora se marcan como resueltas (esos datos viajan en el respaldo de estado,
 *     ver stateBackup.ts) y countPending solo cuenta lo que realmente se sube.
 *  4) Orden de subida respetando claves foráneas (workouts -> sets -> rep_events...).
 *  5) Backoff exponencial real según intentos.
 */
import { openDatabase, queryAsync, execAsync } from "@/modules/persistence/db";
import { getSupabase } from "./supabaseClient";
import { getCachedDeviceId } from "./deviceIdentity";

const BATCH_SIZE = parseInt(process.env.EXPO_PUBLIC_SYNC_BATCH_SIZE ?? "100", 10);

/** En orden de dependencias (padres primero). */
export const SYNCABLE_TABLES = [
  "workouts",
  "sets",
  "rep_events",
  "body_metrics",
  "nutrition_logs",
  "hydration_logs",
  "health_connect_cache",
  "personal_records",
  "free_activities"
] as const;

export type TableName = typeof SYNCABLE_TABLES[number];

// Columnas que cada tabla expone en la nube. Las que no existan en SQLite se ignoran.
export const TABLE_COLUMNS: Record<TableName, string[]> = {
  workouts: ["id", "device_id", "name", "notes", "started_at", "ended_at",
    "duration_sec", "total_volume_kg", "status", "exercise_order",
    "created_at", "updated_at", "synced_at"],
  sets: ["id", "device_id", "workout_id", "exercise_id", "set_index",
    "weight_kg", "reps", "partial_reps", "rpe", "tempo_sec", "rest_sec",
    "est_1rm_kg", "volume_kg", "pose_summary", "video_path",
    "created_at", "updated_at", "synced_at"],
  rep_events: ["id", "device_id", "set_id", "rep_index", "eccentric_ms",
    "pause_ms", "concentric_ms", "rom_degrees", "full_rom", "biomechanics",
    "timestamp_ms", "created_at"],
  body_metrics: ["id", "device_id", "weight_kg", "body_fat_pct",
    "muscle_mass_kg", "bone_mass_kg", "water_mass_kg", "chest_cm", "waist_cm",
    "hip_cm", "arm_cm", "thigh_cm", "neck_cm", "shoulders_cm", "forearm_cm", "calf_cm",
    "notes", "source", "measured_at", "created_at", "updated_at", "synced_at"],
  nutrition_logs: ["id", "device_id", "day", "meal_name", "kcal", "protein_g",
    "carbs_g", "fat_g", "fiber_g", "is_supplement", "logged_at",
    "created_at", "updated_at", "synced_at"],
  hydration_logs: ["id", "device_id", "day", "ml", "logged_at",
    "created_at", "updated_at", "synced_at"],
  health_connect_cache: ["id", "device_id", "metric_type", "day",
    "started_at", "ended_at", "value", "unit", "source_app", "raw_meta",
    "ingested_at"],
  personal_records: ["id", "device_id", "exercise_id", "record_type", "value",
    "achieved_at", "set_id", "created_at"],
  free_activities: ["id", "device_id", "name", "name_key", "metric", "minutes", "distance_km",
    "rounds", "sets_count", "reps", "weight_kg", "effort", "rpe", "attribute", "xp", "source",
    "workout_id", "exercise_id", "set_ids", "performed_at", "notes", "deleted_at",
    "created_at", "updated_at", "synced_at"]
};

/** Columnas que en la nube son jsonb y en SQLite son TEXT (JSON). */
export const JSON_COLUMNS = ["tempo_sec", "pose_summary", "exercise_order", "biomechanics", "raw_meta", "pose_config"];
/** Columnas booleanas (SQLite 0/1). */
export const BOOL_COLUMNS = ["full_rom", "is_supplement", "is_custom"];
/** Columnas de fecha-hora (SQLite ms epoch <-> nube ISO). */
export const TIME_COLUMNS = ["started_at", "ended_at", "measured_at", "logged_at", "achieved_at",
  "created_at", "updated_at", "synced_at", "ingested_at", "performed_at", "deleted_at"];

export interface SyncRunResult {
  pushed: number;
  failed: number;
  errorMessage?: string;
}

const localColsCache = new Map<string, Set<string>>();

/** Columnas reales de una tabla SQLite (cacheado). */
export async function localColumns(db: any, table: string): Promise<Set<string>> {
  const hit = localColsCache.get(table);
  if (hit) return hit;
  const info = await queryAsync<{ name: string }>(db, `PRAGMA table_info(${table})`, []);
  const set = new Set(info.map((c) => c.name));
  localColsCache.set(table, set);
  return set;
}

const sqlList = (n: number) => Array(n).fill("?").join(",");
const SYNCABLE_SQL = SYNCABLE_TABLES.map((t) => `'${t}'`).join(",");

/**
 * Drena una tanda de sync_queue. Devuelve el número de registros subidos.
 * El sync worker invoca esto en bucle hasta que devuelva pushed=0.
 */
export async function drainSyncQueue(): Promise<SyncRunResult> {
  const db = await openDatabase();
  const deviceId = getCachedDeviceId();
  const now0 = Date.now();

  // 0) Higiene: lo encolado de tablas que no subimos no debe quedarse pendiente.
  await execAsync(
    db,
    `UPDATE sync_queue SET synced_at = ? WHERE synced_at IS NULL AND table_name NOT IN (${SYNCABLE_SQL})`,
    [now0]
  );

  // 1) Leer pendientes (solo tablas que sabemos subir)
  const pending = await queryAsync<{
    id: number; table_name: TableName; record_id: string; operation: string; attempts: number;
  }>(
    db,
    `SELECT id, table_name, record_id, operation, attempts
     FROM sync_queue
     WHERE synced_at IS NULL AND next_retry_at <= ? AND table_name IN (${SYNCABLE_SQL})
     ORDER BY queued_at ASC
     LIMIT ?`,
    [now0, BATCH_SIZE]
  );

  if (pending.length === 0) return { pushed: 0, failed: 0 };

  // 2) Sin Supabase configurado no hay nada que hacer.
  const supabase = await getSupabase();
  if (!supabase) return { pushed: 0, failed: 0, errorMessage: "Supabase no configurado" };

  // 3) Agrupar por tabla
  const byTable = new Map<TableName, { queueId: number; recordId: string; attempts: number }[]>();
  for (const p of pending) {
    const arr = byTable.get(p.table_name) ?? [];
    arr.push({ queueId: p.id, recordId: p.record_id, attempts: p.attempts ?? 0 });
    byTable.set(p.table_name, arr);
  }

  let pushed = 0;
  let failed = 0;
  let lastError: string | undefined;

  // 4) Procesar tabla a tabla en el orden de dependencias
  for (const table of SYNCABLE_TABLES) {
    const items = byTable.get(table);
    if (!items || items.length === 0) continue;
    const queueIds = items.map((i) => i.queueId);

    try {
      const have = await localColumns(db, table);
      const selectCols = TABLE_COLUMNS[table].filter((c) => have.has(c));
      const rows = await queryAsync<any>(
        db,
        `SELECT ${selectCols.join(", ")} FROM ${table} WHERE id IN (${sqlList(items.length)})`,
        items.map((i) => i.recordId)
      );
      const normalized = rows.map((row) => normalizeRow(table, row, deviceId));

      if (normalized.length > 0) {
        // Claves foráneas de la nube: los ejercicios referenciados deben existir.
        if (table === "sets" || table === "personal_records") {
          await ensureExercisesRemote(db, supabase, rows.map((r) => r.exercise_id).filter(Boolean));
        }
        const { error } = await supabase
          .from(table)
          .upsert(normalized, { onConflict: "id", ignoreDuplicates: false });
        if (error) throw error;
      }

      const now = Date.now();
      await execAsync(
        db,
        `UPDATE sync_queue SET synced_at = ? WHERE id IN (${sqlList(queueIds.length)})`,
        [now, ...queueIds]
      );
      if (have.has("synced_at") && rows.length > 0) {
        await execAsync(
          db,
          `UPDATE ${table} SET synced_at = ? WHERE id IN (${sqlList(rows.length)})`,
          [now, ...rows.map((r) => r.id)]
        );
      }
      pushed += items.length;
    } catch (err: any) {
      failed += items.length;
      lastError = err?.message ?? String(err);
      const maxAttempts = Math.max(...items.map((i) => i.attempts));
      const delay = Math.min(30 * 60_000, 30_000 * Math.pow(2, maxAttempts));
      await execAsync(
        db,
        `UPDATE sync_queue SET attempts = attempts + 1, last_error = ?, next_retry_at = ?
         WHERE id IN (${sqlList(queueIds.length)})`,
        [lastError, Date.now() + delay, ...queueIds]
      ).catch(() => {});
    }
  }

  // 5) Log de la corrida (opcional)
  await logSyncRun(deviceId, pushed, failed, lastError);

  return { pushed, failed, errorMessage: lastError };
}

/** Sube a la nube los ejercicios que referencian sets/personal_records (FK). */
async function ensureExercisesRemote(db: any, supabase: any, ids: string[]): Promise<void> {
  const uniq = [...new Set(ids)];
  if (uniq.length === 0) return;
  const have = await localColumns(db, "exercises");
  const cols = ["id", "name", "category", "primary_muscle", "secondary_muscles", "pose_config",
    "is_custom", "created_at", "updated_at"].filter((c) => have.has(c));
  const rows = await queryAsync<any>(
    db, `SELECT ${cols.join(", ")} FROM exercises WHERE id IN (${sqlList(uniq.length)})`, uniq
  );
  if (rows.length === 0) return;
  const out = rows.map((r) => {
    const o: any = {};
    for (const c of cols) o[c] = convertToRemote(c, r[c]);
    return o;
  });
  const { error } = await supabase.from("exercises").upsert(out, { onConflict: "id" });
  if (error) throw error;
}

// --- Helpers ---------------------------------------------------------------

function convertToRemote(col: string, v: any): any {
  if (v === null || v === undefined) return null;
  if (JSON_COLUMNS.includes(col)) {
    if (typeof v === "string") { try { return v ? JSON.parse(v) : null; } catch { return null; } }
    return v;
  }
  if (BOOL_COLUMNS.includes(col)) return !!v;
  if (TIME_COLUMNS.includes(col)) return typeof v === "number" ? new Date(v).toISOString() : v;
  return v;
}

export function normalizeRow(table: TableName, row: any, deviceId: string): any {
  const out: any = {};
  for (const col of TABLE_COLUMNS[table]) {
    if (col === "device_id") { out[col] = deviceId; continue; }
    if (!(col in row)) continue; // columna que no existe en SQLite: se omite
    out[col] = convertToRemote(col, row[col]);
  }
  return out;
}

async function logSyncRun(deviceId: string, pushed: number, failed: number, err?: string) {
  try {
    const supabase = await getSupabase();
    if (!supabase) return;
    await supabase.from("sync_log").insert({
      device_id: deviceId,
      table_name: "_batch",
      records_pushed: pushed,
      status: failed > 0 ? "error" : "ok",
      error_message: err ?? null
    });
  } catch {
    // El log es best-effort
  }
}

/** Cuenta cuántos registros hay pendientes de subir (solo tablas que se suben). */
export async function countPending(): Promise<number> {
  const db = await openDatabase();
  const row = await queryAsync<{ cnt: number }>(
    db,
    `SELECT COUNT(*) as cnt FROM sync_queue WHERE synced_at IS NULL AND table_name IN (${SYNCABLE_SQL})`,
    []
  );
  return row[0]?.cnt ?? 0;
}

/**
 * Vuelve a encolar TODAS las filas locales de las tablas que se suben.
 * Se usa al vincular la cuenta: cubre datos creados antes de que existieran los
 * triggers nuevos y datos que se subieron bajo otra identidad de dispositivo.
 * Es idempotente (la subida es un upsert por id).
 */
export async function requeueAllLocal(): Promise<number> {
  const db = await openDatabase();
  const now = Date.now();
  let total = 0;
  for (const table of SYNCABLE_TABLES) {
    if (table === "health_connect_cache") continue; // se vuelve a leer de Health Connect
    const rows = await queryAsync<{ id: string }>(db, `SELECT id FROM ${table}`, []);
    for (const r of rows) {
      await execAsync(
        db,
        `INSERT INTO sync_queue (table_name, record_id, operation, payload, queued_at, next_retry_at)
         SELECT ?, ?, 'upsert', NULL, ?, ?
         WHERE NOT EXISTS (SELECT 1 FROM sync_queue WHERE table_name = ? AND record_id = ? AND synced_at IS NULL)`,
        [table, r.id, now, now, table, r.id]
      );
      total++;
    }
  }
  return total;
}
