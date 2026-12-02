/**
 * workoutSummary.ts - Resumen de un entreno (para la pantalla de "Entreno completado").
 *  - getActiveWorkoutSummary(): entreno abierto (in_progress) con al menos 1 serie, o null.
 *  - finishActiveWorkout(): lo cierra (completed) y devuelve su resumen.
 * Solo SQL sobre las tablas existentes; los récords cuentan solo si ya había historial
 * previo de ese ejercicio (la primera vez que haces un ejercicio no es "récord").
 */
import { openDatabase, queryAsync, execAsync } from "@/modules/persistence/db";

export interface ExerciseSummary {
  exerciseId: string; name: string; category: string;
  sets: number; reps: number; volumeKg: number; bestWeightKg: number;
}
export interface WorkoutSummaryData {
  workoutId: string;
  name: string;
  startedAt: number;
  endedAt: number;
  durationSec: number;
  totalVolumeKg: number;
  totalSets: number;
  totalReps: number;
  exercises: ExerciseSummary[];
  prs: { exerciseId: string; name: string; value: number }[];
  /** Entreno completado anterior (para comparar volumen). */
  previous: { volumeKg: number; durationSec: number | null } | null;
}

async function buildSummary(db: any, w: { id: string; name: string; started_at: number }): Promise<WorkoutSummaryData | null> {
  const ex = await queryAsync<any>(
    db,
    `SELECT s.exercise_id AS exerciseId, COALESCE(e.name, s.exercise_id) AS name, COALESCE(e.category, 'free_weight') AS category,
            COUNT(*) AS sets, COALESCE(SUM(s.reps), 0) AS reps, COALESCE(SUM(s.volume_kg), 0) AS volumeKg,
            COALESCE(MAX(s.weight_kg), 0) AS bestWeightKg
     FROM sets s LEFT JOIN exercises e ON e.id = s.exercise_id
     WHERE s.workout_id = ?
     GROUP BY s.exercise_id
     ORDER BY MIN(s.created_at) ASC`,
    [w.id]
  );
  if (ex.length === 0) return null;

  const last = await queryAsync<{ m: number | null }>(db, "SELECT MAX(created_at) AS m FROM sets WHERE workout_id = ?", [w.id]);
  const endedAt = last[0]?.m ?? w.started_at;
  const totalVolume = ex.reduce((a, e) => a + (e.volumeKg ?? 0), 0);

  const prs = await queryAsync<any>(
    db,
    `SELECT p.exercise_id AS exerciseId, COALESCE(e.name, p.exercise_id) AS name, MAX(p.value) AS value
     FROM personal_records p LEFT JOIN exercises e ON e.id = p.exercise_id
     WHERE p.record_type = '1rm'
       AND p.set_id IN (SELECT id FROM sets WHERE workout_id = ?)
       AND EXISTS (SELECT 1 FROM sets s2 WHERE s2.exercise_id = p.exercise_id AND s2.workout_id <> ?)
     GROUP BY p.exercise_id`,
    [w.id, w.id]
  );

  const prev = await queryAsync<{ v: number | null; d: number | null }>(
    db,
    `SELECT total_volume_kg AS v, duration_sec AS d FROM workouts
     WHERE status = 'completed' AND started_at < ? AND COALESCE(total_volume_kg, 0) > 0
     ORDER BY started_at DESC LIMIT 1`,
    [w.started_at]
  );

  return {
    workoutId: w.id,
    name: w.name,
    startedAt: w.started_at,
    endedAt,
    durationSec: Math.max(0, Math.round((endedAt - w.started_at) / 1000)),
    totalVolumeKg: Math.round(totalVolume),
    totalSets: ex.reduce((a, e) => a + e.sets, 0),
    totalReps: ex.reduce((a, e) => a + e.reps, 0),
    exercises: ex.map((e) => ({ ...e, volumeKg: Math.round(e.volumeKg), bestWeightKg: e.bestWeightKg })),
    prs: prs.map((p) => ({ ...p, value: Math.round(p.value) })),
    previous: prev[0]?.v ? { volumeKg: Math.round(prev[0].v), durationSec: prev[0].d ?? null } : null
  };
}

async function openWorkout(db: any) {
  const rows = await queryAsync<{ id: string; name: string; started_at: number }>(
    db, "SELECT id, name, started_at FROM workouts WHERE status = 'in_progress' ORDER BY started_at DESC LIMIT 1", []
  );
  return rows[0] ?? null;
}

export async function getActiveWorkoutSummary(): Promise<WorkoutSummaryData | null> {
  const db = await openDatabase();
  const w = await openWorkout(db);
  return w ? buildSummary(db, w) : null;
}

/** Cierra el entreno abierto y devuelve su resumen. `onClosed` permite resetear el estado en memoria del recorder. */
export async function finishActiveWorkout(onClosed?: () => void): Promise<WorkoutSummaryData | null> {
  const db = await openDatabase();
  const w = await openWorkout(db);
  if (!w) return null;
  const summary = await buildSummary(db, w);
  if (!summary) return null; // sin series: no hay nada que cerrar
  const now = Date.now();
  await execAsync(
    db,
    `UPDATE workouts SET status = 'completed', ended_at = ?, duration_sec = ?, total_volume_kg = ?, updated_at = ? WHERE id = ?`,
    [summary.endedAt, summary.durationSec, summary.totalVolumeKg, now, w.id]
  );
  onClosed?.();
  return summary;
}
