/**
 * sessionRecorder.ts - Guarda lo que hace el usuario (v0.7).
 * ----------------------------------------------------------------------------
 * ANTES: ninguna pantalla escribía series ni entrenos en SQLite (persistSet no se
 * llamaba nunca y la tabla `exercises` quedaba vacía), así que historial, rachas,
 * volumen, 1RM, recuperación muscular y progresión doble no tenían datos.
 *
 * AHORA:
 *   - ensureExercise(): inserta el ejercicio (desde los presets) si no existe.
 *   - getOrStartWorkout(): una sesión por "bloque de entreno"; si pasan >3 h sin
 *     series se cierra la anterior y se abre otra.
 *   - recordSet(): guarda la serie (con volumen efectivo y 1RM), detecta récords
 *     personales y actualiza el volumen de la sesión.
 *   - setRestForSet(): anota el descanso real que se tomó tras la serie.
 */
import { openDatabase, queryAsync, execAsync } from "./db";
import { persistSet, estimate1RM } from "./repositories/setRepo";
import { EXERCISE_PRESETS, type ExercisePreset } from "@/modules/biomechanics/exercisePresets";
import { useSettingsStore } from "@/store/settingsStore";

const SESSION_GAP_MS = 3 * 3600 * 1000;
let activeWorkoutId: string | null = null;
let lastSetAt = 0;

/** Olvida la sesión en memoria (tras cerrar el entreno desde el resumen) para que la próxima serie abra uno nuevo. */
export function resetActiveWorkout(): void {
  activeWorkoutId = null;
  lastSetAt = 0;
}

const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

// ---------------------------------------------------------------------------
export async function ensureExercise(preset: ExercisePreset): Promise<void> {
  const db = await openDatabase();
  const now = Date.now();
  await execAsync(
    db,
    `INSERT OR IGNORE INTO exercises
       (id, name, category, primary_muscle, secondary_muscles, pose_config, is_custom, created_at, updated_at, synced_at)
     VALUES (?, ?, ?, ?, NULL, NULL, 0, ?, ?, NULL)`,
    [preset.id, preset.name, preset.category, preset.primaryMuscle ?? null, now, now]
  );
}

// ---------------------------------------------------------------------------
export async function getOrStartWorkout(now = Date.now()): Promise<string> {
  if (activeWorkoutId && now - lastSetAt < SESSION_GAP_MS) return activeWorkoutId;
  const db = await openDatabase();

  // ¿Hay una sesión abierta reciente (p. ej. tras reiniciar la app)? Se reutiliza.
  const open = await queryAsync<{ id: string; last: number }>(
    db,
    `SELECT w.id as id, COALESCE((SELECT MAX(created_at) FROM sets WHERE workout_id = w.id), w.started_at) as last
     FROM workouts w WHERE w.status = 'in_progress' ORDER BY w.started_at DESC LIMIT 1`
  );
  if (open[0] && now - open[0].last < SESSION_GAP_MS) {
    activeWorkoutId = open[0].id;
    lastSetAt = open[0].last;
    return activeWorkoutId;
  }

  // Cierra las sesiones viejas que quedaron abiertas.
  await execAsync(
    db,
    `UPDATE workouts SET
       status = 'completed',
       ended_at = COALESCE((SELECT MAX(created_at) FROM sets WHERE workout_id = workouts.id), started_at),
       duration_sec = CAST((COALESCE((SELECT MAX(created_at) FROM sets WHERE workout_id = workouts.id), started_at) - started_at) / 1000 AS INTEGER),
       updated_at = ?
     WHERE status = 'in_progress'`,
    [now]
  );

  const id = uid();
  const d = new Date(now);
  await execAsync(
    db,
    `INSERT INTO workouts
       (id, name, notes, started_at, ended_at, duration_sec, total_volume_kg, status, exercise_order, created_at, updated_at, synced_at)
     VALUES (?, ?, NULL, ?, NULL, NULL, 0, 'in_progress', NULL, ?, ?, NULL)`,
    [id, `Entreno ${d.getDate()}/${d.getMonth() + 1}`, now, now, now]
  );
  activeWorkoutId = id;
  lastSetAt = now;
  return id;
}

// ---------------------------------------------------------------------------
/** Fracción del peso corporal que se mueve en ejercicios de calistenia (estimación). */
const BODY_FACTOR: Record<string, number> = {
  pull_up: 1.0, chin_up: 1.0, towel_pull_up: 1.0, hanging_leg_raise: 0.4, hanging_knee_raise: 0.4,
  tricep_dips: 0.85, push_up: 0.65, wide_push_up: 0.65, diamond_push_up: 0.65, pike_push_up: 0.7
};

/** Volumen efectivo: en calistenia suma una parte del peso corporal; si no, peso × reps. */
export function effectiveVolume(preset: ExercisePreset, extraKg: number, reps: number, bodyKg: number | null): number {
  if (preset.category === "calisthenic" && bodyKg) {
    const f = BODY_FACTOR[preset.id] ?? 0.6;
    return Math.round((bodyKg * f + extraKg) * reps);
  }
  return Math.round(extraKg * reps);
}

export interface RecordedSet {
  setId: string;
  workoutId: string;
  setIndex: number;
  est1rm: number;
  volume: number;
  isPR: boolean;
}

export async function recordSet(input: {
  exerciseId: string;
  weightKg: number;       // carga extra (0 = peso corporal)
  reps: number;
  partialReps?: number;
  tempoSec?: { eccentric: number; concentric: number };
}): Promise<RecordedSet | null> {
  const preset = EXERCISE_PRESETS[input.exerciseId];
  if (!preset || input.reps <= 0) return null;

  const now = Date.now();
  await ensureExercise(preset);
  const workoutId = await getOrStartWorkout(now);
  const db = await openDatabase();

  const idxRow = await queryAsync<{ c: number }>(
    db, `SELECT COUNT(*) as c FROM sets WHERE workout_id = ? AND exercise_id = ?`, [workoutId, preset.id]
  );
  const setIndex = (idxRow[0]?.c ?? 0) + 1;
  const bodyKg = useSettingsStore.getState().weightKg ?? null;
  const volume = effectiveVolume(preset, input.weightKg, input.reps, bodyKg);

  // Mejor 1RM previo (antes de insertar) para saber si es récord.
  const prevRow = await queryAsync<{ m: number | null }>(
    db, `SELECT MAX(est_1rm_kg) as m FROM sets WHERE exercise_id = ?`, [preset.id]
  );
  const prevBest = prevRow[0]?.m ?? null;

  const saved = await persistSet({
    workoutId, exerciseId: preset.id, setIndex,
    weightKg: input.weightKg, reps: input.reps, partialReps: input.partialReps ?? 0,
    tempoSec: input.tempoSec, volumeKg: volume
  });

  const est1rm = estimate1RM(input.weightKg, input.reps);
  const isPR = est1rm > 0 && prevBest !== null && prevBest > 0 && est1rm > prevBest + 0.01;
  if (est1rm > 0 && (prevBest === null || est1rm > prevBest)) {
    await execAsync(
      db,
      `INSERT INTO personal_records (id, exercise_id, record_type, value, achieved_at, set_id) VALUES (?, ?, '1rm', ?, ?, ?)`,
      [uid(), preset.id, est1rm, now, saved.id]
    );
  }

  await execAsync(
    db, `UPDATE workouts SET total_volume_kg = COALESCE(total_volume_kg, 0) + ?, updated_at = ? WHERE id = ?`,
    [volume, now, workoutId]
  );
  lastSetAt = now;
  return { setId: saved.id, workoutId, setIndex, est1rm, volume, isPR };
}

/** Descanso real (s) que se tomó tras la serie. */
export async function setRestForSet(setId: string, restSec: number): Promise<void> {
  const db = await openDatabase();
  await execAsync(db, `UPDATE sets SET rest_sec = ?, updated_at = ? WHERE id = ?`, [Math.round(restSec), Date.now(), setId]);
}

/** Descanso medio por ejercicio (últimas N series con dato). */
export async function getRestHistory(exerciseId: string, limit = 10): Promise<{ avg: number | null; samples: number }> {
  const db = await openDatabase();
  const rows = await queryAsync<{ rest_sec: number }>(
    db,
    `SELECT rest_sec FROM sets WHERE exercise_id = ? AND rest_sec IS NOT NULL AND rest_sec > 0 ORDER BY created_at DESC LIMIT ?`,
    [exerciseId, limit]
  );
  if (rows.length === 0) return { avg: null, samples: 0 };
  return { avg: Math.round(rows.reduce((a, r) => a + r.rest_sec, 0) / rows.length), samples: rows.length };
}
