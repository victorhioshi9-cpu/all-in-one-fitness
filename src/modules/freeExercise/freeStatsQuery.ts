/**
 * freeStatsQuery.ts - Lectura mínima de ejercicios libres para estadísticas / XP.
 * Archivo separado (solo depende de la BD) para no crear ciclos de importación con statsRepo.
 */
import { openDatabase, queryAsync } from "@/modules/persistence/db";
import type { FreeAttribute, FreeEffort, FreeMetric } from "./types";

export interface FreeStatRow {
  performed_at: number;
  metric: FreeMetric;
  minutes: number | null;
  distance_km: number | null;
  rounds: number | null;
  effort: FreeEffort;
  rpe: number | null;
  attribute: FreeAttribute | null;
}

/** Actividades libres sin series (tiempo/distancia/rondas). La fuerza ya cuenta por `sets`. */
export async function loadFreeStatRows(): Promise<FreeStatRow[]> {
  try {
    const db = await openDatabase();
    return await queryAsync<FreeStatRow>(
      db,
      `SELECT performed_at, metric, minutes, distance_km, rounds, effort, rpe, attribute
       FROM free_activities WHERE deleted_at IS NULL AND metric <> 'strength'
       ORDER BY performed_at ASC`
    );
  } catch (err) {
    console.warn("[freeExercise] no se pudieron leer actividades libres:", err);
    return []; // nunca rompe las estadísticas
  }
}
