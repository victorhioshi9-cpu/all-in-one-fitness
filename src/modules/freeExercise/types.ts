/**
 * types.ts - Tipos del módulo "Ejercicios libres" (v0.12).
 * Un ejercicio libre es cualquier actividad que el usuario registra por su cuenta
 * (fuera del catálogo o de una rutina guiada). Lo que el usuario indica es la
 * fuente de verdad: la app no lo rechaza ni lo corrige.
 */
export type FreeMetric = "strength" | "duration" | "distance" | "rounds";
export type FreeEffort = "suave" | "moderado" | "intenso";
export type FreeAttribute = "fuerza" | "resistencia" | "movilidad";

/** Etiqueta de trazabilidad: distingue estos registros en análisis estrictos sin dejar de sumarlos. */
export const FREE_SOURCE = "free_exercise" as const;

export interface FreeInput {
  name: string;
  metric: FreeMetric;
  /** Duración total en minutos (metric 'duration'; opcional en 'distance' y 'rounds'). */
  minutes?: number | null;
  distanceKm?: number | null;
  rounds?: number | null;
  /** Solo 'strength'. */
  sets?: number | null;
  reps?: number | null;
  weightKg?: number | null;
  effort: FreeEffort;
  /** Esfuerzo percibido 1-10 (opcional). Si viene, tiene prioridad sobre `effort`. */
  rpe?: number | null;
  attribute?: FreeAttribute | null;
  notes?: string | null;
  performedAt?: number;
}

export interface FreeRow {
  id: string;
  name: string;
  name_key: string;
  metric: FreeMetric;
  minutes: number | null;
  distance_km: number | null;
  rounds: number | null;
  sets_count: number | null;
  reps: number | null;
  weight_kg: number | null;
  effort: FreeEffort;
  rpe: number | null;
  attribute: FreeAttribute | null;
  xp: number;
  source: typeof FREE_SOURCE;
  workout_id: string | null;
  exercise_id: string | null;
  set_ids: string | null;
  performed_at: number;
  notes: string | null;
  deleted_at: number | null;
}
