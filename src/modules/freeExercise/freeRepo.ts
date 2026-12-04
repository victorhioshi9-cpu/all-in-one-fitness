/**
 * freeRepo.ts - Guarda y consulta ejercicios libres (SQLite, offline-first).
 *
 * Reglas:
 *  - Lo que el usuario indica es la verdad: no se exige que el ejercicio exista en el catálogo.
 *  - 'strength' crea además series REALES (tabla `sets`) con un ejercicio personalizado
 *    (is_custom = 1): así historial, volumen, 1RM y récords funcionan igual que siempre.
 *  - Tiempo / distancia / rondas se guardan solo en `free_activities`.
 *  - Todo registro lleva source = 'free_exercise' (trazabilidad) pero SUMA plenamente.
 */
import { openDatabase, queryAsync, execAsync } from "@/modules/persistence/db";
import { persistSet, estimate1RM } from "@/modules/persistence/repositories/setRepo";
import { getOrStartWorkout } from "@/modules/persistence/sessionRecorder";
import { entryXp, previewXp } from "./freeXp";
import { FREE_SOURCE, type FreeAttribute, type FreeEffort, type FreeInput, type FreeMetric, type FreeRow } from "./types";

const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Nombre normalizado: minúsculas, sin acentos, espacios simples. */
export function nameKeyOf(name: string): string {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

const exerciseIdOf = (key: string): string =>
  "free_" + (key.replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || "actividad");

const positive = (n: number | null | undefined): n is number => typeof n === "number" && isFinite(n) && n > 0;

/** Devuelve un mensaje de error en español o null si los datos son válidos. */
export function validateFree(i: FreeInput): string | null {
  const name = (i.name ?? "").trim();
  if (!name) return "Escribe el nombre de lo que hiciste.";
  if (name.length > 60) return "El nombre es muy largo (máx. 60 caracteres).";
  switch (i.metric) {
    case "strength":
      if (!positive(i.sets) || i.sets > 100) return "Indica cuántas series hiciste (1 a 100).";
      if (!positive(i.reps) || i.reps > 1000) return "Indica las repeticiones por serie (1 a 1000).";
      if (i.weightKg != null && (i.weightKg < 0 || i.weightKg > 1000)) return "El peso debe estar entre 0 y 1000 kg.";
      return null;
    case "duration":
      if (!positive(i.minutes) || i.minutes > 1440) return "Indica la duración en minutos (hasta 1440).";
      return null;
    case "distance":
      if (!positive(i.distanceKm) || i.distanceKm > 1000) return "Indica la distancia en km.";
      if (i.minutes != null && (i.minutes < 0 || i.minutes > 1440)) return "La duración debe estar entre 0 y 1440 min.";
      return null;
    case "rounds":
      if (!positive(i.rounds) || i.rounds > 200) return "Indica el número de rondas (1 a 200).";
      if (i.minutes != null && (i.minutes < 0 || i.minutes > 1440)) return "La duración debe estar entre 0 y 1440 min.";
      return null;
    default:
      return "Elige el tipo de registro.";
  }
}

async function ensureFreeExercise(name: string, key: string, hasWeight: boolean): Promise<string> {
  const db = await openDatabase();
  const id = exerciseIdOf(key);
  const now = Date.now();
  await execAsync(
    db,
    `INSERT OR IGNORE INTO exercises
       (id, name, category, primary_muscle, secondary_muscles, pose_config, is_custom, created_at, updated_at, synced_at)
     VALUES (?, ?, ?, NULL, NULL, NULL, 1, ?, ?, NULL)`,
    [id, name, hasWeight ? "free_weight" : "calisthenic", now, now]
  );
  return id;
}

export interface SavedFree {
  id: string;
  xp: number;
  isPR: boolean;
  workoutId: string | null;
}

export async function saveFreeActivity(input: FreeInput): Promise<SavedFree> {
  const err = validateFree(input);
  if (err) throw new Error(err);

  const db = await openDatabase();
  const name = input.name.trim();
  const key = nameKeyOf(name);
  const now = Date.now();
  const performedAt = input.performedAt ?? now;
  const id = uid();
  const xpInput = {
    metric: input.metric, minutes: input.minutes, distanceKm: input.distanceKm, rounds: input.rounds,
    sets: input.sets, reps: input.reps, weightKg: input.weightKg, effort: input.effort, rpe: input.rpe
  };
  const xp = input.metric === "strength" ? previewXp(xpInput).xp : entryXp(xpInput);

  let workoutId: string | null = null;
  let exerciseId: string | null = null;
  let setIds: string[] = [];
  let isPR = false;

  const run = async () => {
    if (input.metric === "strength") {
      const weight = input.weightKg ?? 0;
      const sets = input.sets as number;
      const reps = input.reps as number;
      exerciseId = await ensureFreeExercise(name, key, weight > 0);
      workoutId = await getOrStartWorkout(now);

      const idxRow = await queryAsync<{ c: number }>(
        db, `SELECT COUNT(*) as c FROM sets WHERE workout_id = ? AND exercise_id = ?`, [workoutId, exerciseId]
      );
      const baseIdx = idxRow[0]?.c ?? 0;
      const prevRow = await queryAsync<{ m: number | null }>(
        db, `SELECT MAX(est_1rm_kg) as m FROM sets WHERE exercise_id = ?`, [exerciseId]
      );
      const prevBest = prevRow[0]?.m ?? null;

      const volume = weight * reps;
      let best = 0, bestSetId: string | null = null;
      for (let n = 1; n <= sets; n++) {
        const saved = await persistSet({
          workoutId, exerciseId, setIndex: baseIdx + n, weightKg: weight, reps,
          rpe: input.rpe ?? undefined, volumeKg: volume
        });
        setIds.push(saved.id);
        const e = estimate1RM(weight, reps);
        if (e > best) { best = e; bestSetId = saved.id; }
      }
      if (best > 0 && (prevBest === null || best > prevBest) && bestSetId) {
        await execAsync(
          db,
          `INSERT INTO personal_records (id, exercise_id, record_type, value, achieved_at, set_id) VALUES (?, ?, '1rm', ?, ?, ?)`,
          [uid(), exerciseId, best, now, bestSetId]
        );
        isPR = prevBest !== null && prevBest > 0 && best > prevBest + 0.01;
      }
      await execAsync(
        db, `UPDATE workouts SET total_volume_kg = COALESCE(total_volume_kg, 0) + ?, updated_at = ? WHERE id = ?`,
        [volume * sets, now, workoutId]
      );
    }

    await execAsync(
      db,
      `INSERT INTO free_activities
        (id, name, name_key, metric, minutes, distance_km, rounds, sets_count, reps, weight_kg,
         effort, rpe, attribute, xp, source, workout_id, exercise_id, set_ids, performed_at, notes,
         deleted_at, created_at, updated_at, synced_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,NULL,?,?,NULL)`,
      [
        id, name, key, input.metric, input.minutes ?? null, input.distanceKm ?? null, input.rounds ?? null,
        input.sets ?? null, input.reps ?? null, input.weightKg ?? null,
        input.effort, input.rpe ?? null, input.attribute ?? null, xp, FREE_SOURCE,
        workoutId, exerciseId, setIds.length ? JSON.stringify(setIds) : null, performedAt,
        input.notes?.trim() || null, now, now
      ]
    );
  };

  // Todo o nada: si algo falla a mitad, no quedan series sin su registro libre.
  const anyDb = db as any;
  if (typeof anyDb.withTransactionAsync === "function") await anyDb.withTransactionAsync(run);
  else await run();

  return { id, xp, isPR, workoutId };
}

// ---------------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------------
export async function listRecent(limit = 15): Promise<FreeRow[]> {
  const db = await openDatabase();
  return queryAsync<FreeRow>(
    db, `SELECT * FROM free_activities WHERE deleted_at IS NULL ORDER BY performed_at DESC LIMIT ?`, [limit]
  );
}

export interface FreeTemplate {
  key: string;
  name: string;
  metric: FreeMetric;
  minutes: number | null;
  distanceKm: number | null;
  rounds: number | null;
  sets: number | null;
  reps: number | null;
  weightKg: number | null;
  effort: FreeEffort;
  attribute: FreeAttribute | null;
  count: number;
  lastAt: number;
}

/** "Mis ejercicios libres": lo que más repites, con los valores de la última vez (1-2 toques). */
export async function listFrequent(limit = 12): Promise<FreeTemplate[]> {
  const db = await openDatabase();
  const rows = await queryAsync<FreeRow>(
    db, `SELECT * FROM free_activities WHERE deleted_at IS NULL ORDER BY performed_at DESC LIMIT 300`
  );
  const map = new Map<string, FreeTemplate>();
  for (const r of rows) {
    const hit = map.get(r.name_key);
    if (hit) { hit.count++; continue; } // la primera fila vista es la más reciente
    map.set(r.name_key, {
      key: r.name_key, name: r.name, metric: r.metric, minutes: r.minutes, distanceKm: r.distance_km,
      rounds: r.rounds, sets: r.sets_count, reps: r.reps, weightKg: r.weight_kg, effort: r.effort,
      attribute: r.attribute, count: 1, lastAt: r.performed_at
    });
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count || b.lastAt - a.lastAt).slice(0, limit);
}

/** Autocompletado con TU historial personal. */
export async function suggestNames(prefix: string, limit = 6): Promise<string[]> {
  const q = nameKeyOf(prefix);
  if (!q) return [];
  const all = await listFrequent(60);
  return all.filter((t) => t.key.includes(q) && t.key !== q).slice(0, limit).map((t) => t.name);
}

/** Borrado lógico del registro (se sincroniza) + limpieza de las series que creó. */
export async function deleteFreeActivity(id: string): Promise<void> {
  const db = await openDatabase();
  const rows = await queryAsync<FreeRow>(db, `SELECT * FROM free_activities WHERE id = ?`, [id]);
  const row = rows[0];
  if (!row) return;
  const now = Date.now();
  const run = async () => {
    let ids: string[] = [];
    try { ids = row.set_ids ? JSON.parse(row.set_ids) : []; } catch { ids = []; }
    if (ids.length) {
      const ph = ids.map(() => "?").join(",");
      await execAsync(db, `DELETE FROM personal_records WHERE set_id IN (${ph})`, ids);
      await execAsync(db, `DELETE FROM sets WHERE id IN (${ph})`, ids);
      if (row.workout_id) {
        await execAsync(
          db,
          `UPDATE workouts SET total_volume_kg = COALESCE((SELECT SUM(volume_kg) FROM sets WHERE workout_id = workouts.id), 0), updated_at = ? WHERE id = ?`,
          [now, row.workout_id]
        );
      }
    }
    await execAsync(db, `UPDATE free_activities SET deleted_at = ?, updated_at = ? WHERE id = ?`, [now, now, id]);
  };
  const anyDb = db as any;
  if (typeof anyDb.withTransactionAsync === "function") await anyDb.withTransactionAsync(run);
  else await run();
}
