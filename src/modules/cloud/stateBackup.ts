/**
 * stateBackup.ts - Respaldo/restauración del "estado" de la app que NO viaja
 * fila a fila: ajustes (perfil, objetivos), logros, y tablas pequeñas
 * (rutinas propias, plan de comidas, recordatorios, ciclos, calendario...).
 *
 * Se guarda como un único JSON en `app_state_backups` (clave: device_id).
 * No se respaldan: la clave de USDA (secreto), fotos de físico (rutas locales que
 * no existirán tras reinstalar) ni cachés derivadas.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { openDatabase, queryAsync, execAsync } from "@/modules/persistence/db";
import { getSupabase } from "./supabaseClient";
import { getCachedDeviceId } from "./deviceIdentity";
import { localColumns } from "./syncService";
import { sanitizeAvatarForBackup, mergeAvatarProgress } from "@/modules/avatar/progressMerge";

/** Progreso del perfil (XP, rango, retos cobrados, marcos y títulos). La foto NO se respalda (ruta local). */
export const AVATAR_KEY = "aio_avatar_v1";

export const BACKUP_ASYNC_KEYS = ["aio_settings", "aio_achievements_v1", "aio_voice_enabled", AVATAR_KEY];

export const BACKUP_SQL_TABLES: { table: string; where?: string }[] = [
  { table: "user_settings" },
  { table: "routines" },
  { table: "periodization_cycles" },
  { table: "weekly_meal_plan" },
  { table: "shopping_list_items" },
  { table: "local_reminders" },
  { table: "planned_sessions" },
  { table: "calendar_days" },
  { table: "foods", where: "source <> 'precargado'" }, // solo alimentos propios/importados
  { table: "supplement_logs" }
];

export interface AppState {
  version: 1;
  savedAt: number;
  asyncStorage: Record<string, string>;
  tables: Record<string, any[]>;
}

export async function collectState(): Promise<AppState> {
  const db = await openDatabase();
  const asyncStorage: Record<string, string> = {};
  for (const key of BACKUP_ASYNC_KEYS) {
    const v = await AsyncStorage.getItem(key);
    if (v !== null) asyncStorage[key] = key === AVATAR_KEY ? sanitizeAvatarForBackup(v) : v;
  }
  const tables: Record<string, any[]> = {};
  for (const { table, where } of BACKUP_SQL_TABLES) {
    try {
      tables[table] = await queryAsync<any>(db, `SELECT * FROM ${table}${where ? ` WHERE ${where}` : ""}`, []);
    } catch (e) {
      console.warn(`[stateBackup] no se pudo leer ${table}:`, e);
    }
  }
  return { version: 1, savedAt: Date.now(), asyncStorage, tables };
}

/** Hash barato para no resubir si nada cambió (ignora savedAt). */
function fingerprint(state: AppState): string {
  const str = JSON.stringify({ a: state.asyncStorage, t: state.tables });
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return `${str.length}:${h}`;
}

let _lastFingerprint: string | null = null;

/** Sube el estado. Devuelve true si subió algo. */
export async function backupAppState(force = false): Promise<boolean> {
  const supabase = await getSupabase();
  if (!supabase) return false;
  const state = await collectState();
  const fp = fingerprint(state);
  if (!force && fp === _lastFingerprint) return false;
  const { error } = await supabase.from("app_state_backups").upsert(
    { device_id: getCachedDeviceId(), state, updated_at: new Date().toISOString() },
    { onConflict: "device_id" }
  );
  if (error) throw error;
  _lastFingerprint = fp;
  return true;
}

/** Lo usa el sync worker: respalda en segundo plano si hay sesión vinculada. */
export async function maybeBackupState(isLinked: () => Promise<boolean>): Promise<void> {
  try {
    if (await isLinked()) await backupAppState(false);
  } catch (e) {
    console.warn("[stateBackup] respaldo falló:", e);
  }
}

export interface StateRestoreResult { restored: boolean; tables: number; rows: number; skipped: number }

/** Descarga y aplica el estado guardado en la nube. El remoto manda ante conflictos. */
export async function restoreAppState(): Promise<StateRestoreResult> {
  const supabase = await getSupabase();
  if (!supabase) return { restored: false, tables: 0, rows: 0, skipped: 0 };
  const { data, error } = await supabase
    .from("app_state_backups").select("state").eq("device_id", getCachedDeviceId()).maybeSingle();
  if (error) throw error;
  const state = data?.state as AppState | undefined;
  if (!state || state.version !== 1) return { restored: false, tables: 0, rows: 0, skipped: 0 };

  // 1) AsyncStorage (solo claves de la lista blanca)
  let pairs = Object.entries(state.asyncStorage ?? {}).filter(([k]) => BACKUP_ASYNC_KEYS.includes(k)) as [string, string][];
  // El progreso del perfil se FUSIONA con el local (máximos y uniones): restaurar nunca lo hace retroceder.
  if (pairs.some(([k]) => k === AVATAR_KEY)) {
    const localAvatar = await AsyncStorage.getItem(AVATAR_KEY);
    pairs = pairs.map(([k, v]) => (k === AVATAR_KEY ? [k, mergeAvatarProgress(localAvatar, v)] : [k, v]) as [string, string]);
  }
  if (pairs.length > 0) await AsyncStorage.multiSet(pairs as [string, string][]);

  // 2) Tablas SQLite
  const db = await openDatabase();
  let rows = 0, skipped = 0, tables = 0;
  for (const { table } of BACKUP_SQL_TABLES) {
    const list = state.tables?.[table];
    if (!list || list.length === 0) continue;
    tables++;
    const have = await localColumns(db, table);
    for (const row of list) {
      const cols = Object.keys(row).filter((c) => have.has(c));
      if (cols.length === 0) { skipped++; continue; }
      try {
        await execAsync(
          db,
          `INSERT OR REPLACE INTO ${table} (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`,
          cols.map((c) => row[c])
        );
        rows++;
      } catch (e) {
        skipped++;
        console.warn(`[stateBackup] fila omitida en ${table}:`, e);
      }
    }
  }

  // 3) Recargar los ajustes en memoria (zustand) para que la app los use ya
  try {
    const { useSettingsStore } = require("@/store/settingsStore");
    await useSettingsStore.getState().loadFromStorage();
  } catch (e) {
    console.warn("[stateBackup] no se pudo recargar settingsStore:", e);
  }
  // ...y el progreso del perfil (rango, XP, marcos) para que se vea al instante
  try {
    const { useAvatarStore } = require("@/modules/avatar/avatarStore");
    await useAvatarStore.getState().load();
  } catch (e) {
    console.warn("[stateBackup] no se pudo recargar avatarStore:", e);
  }
  return { restored: true, tables, rows, skipped };
}
