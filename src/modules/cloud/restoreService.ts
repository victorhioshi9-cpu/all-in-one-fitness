/**
 * restoreService.ts - Descarga de la nube los datos de la cuenta y los mete en
 * SQLite local (entrenos, series, medidas, comidas, agua, récords).
 *
 * - Va en orden de dependencias (hay claves foráneas locales: PRAGMA foreign_keys = ON).
 * - INSERT OR IGNORE por id: lo que ya existe en el teléfono no se pisa.
 * - Las filas restauradas se marcan como ya sincronizadas para no volver a subirlas.
 */
import { openDatabase, queryAsync, execAsync } from "@/modules/persistence/db";
import { getSupabase } from "./supabaseClient";
import { getCachedDeviceId } from "./deviceIdentity";
import { localColumns, JSON_COLUMNS, BOOL_COLUMNS, TIME_COLUMNS } from "./syncService";

/** Padres primero. */
export const RESTORE_TABLES = [
  "workouts", "sets", "rep_events", "body_metrics", "nutrition_logs", "hydration_logs", "personal_records",
  "free_activities"
] as const;

export interface RestoreResult {
  perTable: Record<string, { fetched: number; inserted: number; skipped: number }>;
  total: number;
}

const PAGE = 1000;

async function fetchAll(supabase: any, table: string, deviceId: string | null): Promise<any[]> {
  const out: any[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = supabase.from(table).select("*");
    if (deviceId) q = q.eq("device_id", deviceId);
    const { data, error } = await q.order("id", { ascending: true }).range(from, from + PAGE - 1);
    if (error) throw error;
    const rows = data ?? [];
    out.push(...rows);
    if (rows.length < PAGE) break;
  }
  return out;
}

/** Nube -> fila SQLite (solo columnas que existen localmente). */
export function toLocalRow(remote: Record<string, any>, have: Set<string>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(remote)) {
    if (k === "device_id" || !have.has(k)) continue;
    if (v === null || v === undefined) { out[k] = null; continue; }
    if (TIME_COLUMNS.includes(k) && typeof v === "string") {
      const t = Date.parse(v);
      out[k] = Number.isNaN(t) ? null : t;
    } else if (JSON_COLUMNS.includes(k) && typeof v === "object") {
      out[k] = JSON.stringify(v);
    } else if (BOOL_COLUMNS.includes(k) || typeof v === "boolean") {
      out[k] = v ? 1 : 0;
    } else {
      out[k] = v;
    }
  }
  return out;
}

async function insertRows(db: any, table: string, rows: any[]): Promise<{ inserted: number; skipped: number }> {
  const have = await localColumns(db, table);
  let inserted = 0, skipped = 0;
  for (const remote of rows) {
    const row = toLocalRow(remote, have);
    const cols = Object.keys(row);
    if (!cols.includes("id")) { skipped++; continue; }
    try {
      const before = await queryAsync<{ c: number }>(db, `SELECT COUNT(*) AS c FROM ${table} WHERE id = ?`, [row.id]);
      if ((before[0]?.c ?? 0) > 0) { skipped++; continue; } // ya existe localmente
      await execAsync(
        db,
        `INSERT OR IGNORE INTO ${table} (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`,
        cols.map((c) => row[c])
      );
      inserted++;
    } catch (e) {
      skipped++; // p. ej. clave foránea sin padre
      console.warn(`[restore] fila omitida en ${table}:`, e);
    }
  }
  return { inserted, skipped };
}

export async function restoreFromCloud(onProgress?: (msg: string) => void): Promise<RestoreResult> {
  const supabase = await getSupabase();
  if (!supabase) throw new Error("Supabase no configurado");
  const dataId = getCachedDeviceId();
  const db = await openDatabase();

  const maxRow = await queryAsync<{ m: number | null }>(db, "SELECT MAX(id) AS m FROM sync_queue", []);
  const queueMark = maxRow[0]?.m ?? 0;

  const perTable: RestoreResult["perTable"] = {};
  let total = 0;

  // Catálogo de ejercicios (las series locales apuntan a él por clave foránea)
  onProgress?.("Descargando ejercicios…");
  const exercises = await fetchAll(supabase, "exercises", null);
  const exRes = await insertRows(db, "exercises", exercises);
  perTable.exercises = { fetched: exercises.length, ...exRes };

  for (const table of RESTORE_TABLES) {
    onProgress?.(`Descargando ${table}…`);
    try {
      const rows = await fetchAll(supabase, table, dataId);
      const res = await insertRows(db, table, rows);
      perTable[table] = { fetched: rows.length, ...res };
      total += res.inserted;
    } catch (e) {
      // Tabla nueva (v0.12): si la migración de Supabase aún no se ejecutó, no se aborta toda la restauración.
      if (table === "free_activities") {
        console.warn("[restore] free_activities no disponible en la nube (¿falta migration_v0.12?):", e);
        perTable[table] = { fetched: 0, inserted: 0, skipped: 0 };
        continue;
      }
      throw e;
    }
  }

  // Lo restaurado ya está en la nube: no lo vuelvas a subir.
  const now = Date.now();
  await execAsync(
    db,
    `UPDATE sync_queue SET synced_at = ? WHERE synced_at IS NULL AND id > ? AND table_name IN (${RESTORE_TABLES.map(() => "?").join(",")})`,
    [now, queueMark, ...RESTORE_TABLES]
  );
  return { perTable, total };
}
