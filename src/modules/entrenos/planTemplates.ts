/**
 * planTemplates.ts — Planes predefinidos importables (1 toque).
 *
 * Cada plan es una colección de rutinas (días) que el usuario puede seguir
 * sin tener que armar nada desde cero. Las rutinas referencian ejercicios
 * por ID de exercisePresets.ts para que el Coach AI pueda abrirlos.
 *
 * Planes incluidos:
 *   1. Full Body 3x/semana (principiante)
 *   2. Push/Pull/Legs 6x/semana (intermedio-avanzado)
 *   3. Upper/Lower 4x/semana (intermedio)
 *   4. Solo pesas corporales (sin equipo, principiante)
 *
 * No modifica routineLibrary.ts ni la DB. Es una capa de navegación extra:
 * el usuario navega los planes, elige uno, ve los días y puede abrir cualquier
 * día en el Coach AI o en el detalle de rutina existente.
 */
import { EXERCISE_PRESETS } from "@/modules/biomechanics/exercisePresets";
import type { Routine, RoutineBlock, Difficulty } from "./routineLibrary";

export interface PlanTemplate {
  id: string;
  name: string;
  emoji: string;
  tagline: string;
  description: string;
  difficulty: Difficulty;
  daysPerWeek: number;
  durationWeeks: string;
  focus: string;
  routines: Routine[];
}

function block(
  exerciseId: string,
  sets: number,
  reps: string,
  restSec: number,
  notes?: string
): RoutineBlock {
  const preset = EXERCISE_PRESETS[exerciseId];
  if (!preset) throw new Error(`planTemplates: ejercicio desconocido "${exerciseId}"`);
  return { exerciseId, name: preset.name, emoji: preset.emoji, sets, reps, restSec, notes };
}

function routine(
  id: string,
  name: string,
  dayOfWeek: Routine["dayOfWeek"],
  focus: string,
  emoji: string,
  difficulty: Difficulty,
  blocks: RoutineBlock[]
): Routine {
  return { id, name, dayOfWeek, focus, emoji, difficulty, blocks };
}

// ============================================================================
// 1. FULL BODY 3x/semana (principiante)
// ============================================================================
const FULL_BODY: PlanTemplate = {
  id: "plan_full_body",
  name: "Full Body 3×/semana",
  emoji: "🦾",
  tagline: "3 días · cuerpo completo · ideal para empezar",
  description:
    "Tres días a la semana, cuerpo completo en cada sesión. Perfecto para principiantes o quien vuelve al gym después de una pausa. Cada día prioriza un movimiento grande + accesorios.",
  difficulty: "principiante",
  daysPerWeek: 3,
  durationWeeks: "8-12 semanas",
  focus: "Fuerza general · técnica · base muscular",
  routines: [
    routine("plan_fb_a", "Full Body A", "Lun", "Sentadilla + Press + Remo", "🦵", "principiante", [
      block("squat", 4, "8-10", 120, "Calienta 2x15 con barra vacía."),
      block("bench_press", 4, "8-10", 90),
      block("row", 3, "10-12", 90, "Remo con barra o mancuerna."),
      block("lateral_raise", 3, "12-15", 60),
      block("plank", 3, "30-45s", 60),
    ]),
    routine("plan_fb_b", "Full Body B", "Mié", "Peso muerto + Press hombros + Dominadas", "🏋️", "principiante", [
      block("deadlift", 3, "5-6", 150, "Técnica primero, peso después."),
      block("dumbbell_shoulder_press", 4, "8-10", 90),
      block("lat_pulldown", 4, "10-12", 90, "O dominadas si puedes."),
      block("dumbbell_curl", 3, "12", 60),
      block("tricep_dips", 3, "10-12", 60),
    ]),
    routine("plan_fb_c", "Full Body C", "Vie", "Prensa + Press inclinado + Core", "💪", "principiante", [
      block("leg_press", 4, "10-12", 120),
      block("incline_press", 4, "8-10", 90),
      block("seated_row_machine", 3, "12", 90),
      block("cable_lateral_raise", 3, "15", 60),
      block("hanging_knee_raise", 3, "12-15", 60),
    ]),
  ],
};

// ============================================================================
// 2. PUSH/PULL/LEGS 6x/semana (intermedio-avanzado)
// ============================================================================
const PPL: PlanTemplate = {
  id: "plan_ppl",
  name: "Push / Pull / Legs",
  emoji: "⚡",
  tagline: "6 días · split clásico · volumen alto",
  description:
    "El split más popular del fitness. Push (pecho/hombros/tríceps), Pull (espalda/bíceps) y Legs (piernas) dos veces por semana. Alto volumen, requiere recuperación sólida.",
  difficulty: "avanzado",
  daysPerWeek: 6,
  durationWeeks: "12-16 semanas",
  focus: "Hipertrofia · volumen · frecuencia alta",
  routines: [
    routine("plan_ppl_push1", "Push 1", "Lun", "Pecho · Hombros · Tríceps", "📦", "avanzado", [
      block("bench_press", 5, "6-8", 120),
      block("incline_press", 4, "8-10", 90),
      block("dumbbell_shoulder_press", 4, "10", 90),
      block("cable_lateral_raise", 4, "15", 60),
      block("tricep_pushdown", 4, "12-15", 60),
      block("skull_crusher", 3, "12", 60),
    ]),
    routine("plan_ppl_pull1", "Pull 1", "Mar", "Espalda · Bíceps", "🏋️", "avanzado", [
      block("deadlift", 3, "5", 180),
      block("pull_up", 4, "8-10", 120, "O lat_pulldown si no puedes."),
      block("row", 4, "8-10", 90),
      block("face_pull", 4, "15", 60),
      block("dumbbell_curl", 4, "10-12", 60),
      block("hammer_curl", 3, "12", 60),
    ]),
    routine("plan_ppl_legs1", "Legs 1", "Mié", "Cuádriceps · Glúteos · Isquios", "🦵", "avanzado", [
      block("squat", 5, "6-8", 150),
      block("romanian_deadlift", 4, "8-10", 120),
      block("leg_press", 4, "12", 90),
      block("leg_curl", 4, "12-15", 60),
      block("calf_raise", 5, "15-20", 45),
    ]),
    routine("plan_ppl_push2", "Push 2", "Jue", "Hombros · Pecho · Tríceps", "📦", "avanzado", [
      block("dumbbell_shoulder_press", 5, "8-10", 120),
      block("dumbbell_bench_press", 4, "10-12", 90),
      block("cable_lateral_raise", 5, "15", 60),
      block("cable_crossover", 4, "15", 60),
      block("tricep_rope_pushdown", 4, "12-15", 60),
      block("diamond_push_up", 3, "Al fallo", 60),
    ]),
    routine("plan_ppl_pull2", "Pull 2", "Vie", "Espalda · Bíceps · Antebrazo", "🏋️", "avanzado", [
      block("lat_pulldown", 5, "10-12", 90),
      block("single_arm_row", 4, "10-12", 90),
      block("cable_row", 4, "12", 90),
      block("reverse_fly", 4, "15", 60),
      block("concentration_curl", 4, "12", 60),
      block("reverse_curl_bar", 3, "15", 60),
    ]),
    routine("plan_ppl_legs2", "Legs 2", "Sáb", "Isquios · Glúteos · Cuádriceps", "🦵", "avanzado", [
      block("romanian_deadlift", 5, "8-10", 120),
      block("front_squat", 4, "8", 120),
      block("leg_press_wide", 4, "12", 90),
      block("leg_extension", 4, "15", 60),
      block("hip_thrust", 4, "12-15", 90),
      block("calf_raise", 5, "20", 45),
    ]),
  ],
};

// ============================================================================
// 3. UPPER/LOWER 4x/semana (intermedio)
// ============================================================================
const UPPER_LOWER: PlanTemplate = {
  id: "plan_upper_lower",
  name: "Upper / Lower 4×/semana",
  emoji: "⚖️",
  tagline: "4 días · equilibrio fuerza-hipertrofia",
  description:
    "Dos días upper (tren superior) + dos días lower (tren inferior). Equilibrio entre fuerza e hipertrofia. Ideal para intermedios que quieren progresar sin 6 días de gym.",
  difficulty: "intermedio",
  daysPerWeek: 4,
  durationWeeks: "10-14 semanas",
  focus: "Fuerza + hipertrofia · recuperación balanceada",
  routines: [
    routine("plan_ul_upper_a", "Upper A", "Lun", "Fuerza tren superior", "💪", "intermedio", [
      block("bench_press", 5, "5-6", 150),
      block("row", 4, "6-8", 120),
      block("dumbbell_shoulder_press", 4, "8-10", 90),
      block("lat_pulldown", 3, "10-12", 90),
      block("tricep_pushdown", 3, "12", 60),
      block("dumbbell_curl", 3, "12", 60),
    ]),
    routine("plan_ul_lower_a", "Lower A", "Mar", "Fuerza tren inferior", "🦵", "intermedio", [
      block("squat", 5, "5-6", 180),
      block("romanian_deadlift", 4, "8", 120),
      block("leg_press", 3, "12", 90),
      block("leg_curl", 3, "12-15", 60),
      block("calf_raise", 4, "15-20", 45),
    ]),
    routine("plan_ul_upper_b", "Upper B", "Jue", "Hipertrofia tren superior", "💪", "intermedio", [
      block("incline_press", 4, "10-12", 90),
      block("pull_up", 4, "8-10", 120),
      block("cable_lateral_raise", 4, "15", 60),
      block("cable_row", 4, "12", 90),
      block("skull_crusher", 3, "12-15", 60),
      block("hammer_curl", 3, "12", 60),
    ]),
    routine("plan_ul_lower_b", "Lower B", "Vie", "Hipertrofia tren inferior", "🦵", "intermedio", [
      block("deadlift", 3, "5", 180),
      block("front_squat", 4, "8-10", 120),
      block("hip_thrust", 4, "12", 90),
      block("leg_extension", 3, "15", 60),
      block("hip_abductor", 3, "15", 60),
      block("calf_raise", 4, "20", 45),
    ]),
  ],
};

// ============================================================================
// 4. SOLO PESAS CORPORALES (sin equipo, principiante)
// ============================================================================
const BODYWEIGHT: PlanTemplate = {
  id: "plan_bodyweight",
  name: "Solo pesas corporales",
  emoji: "🤸",
  tagline: "3-4 días · sin equipo · en casa",
  description:
    "Rutinas con ejercicios de peso corporal, sin necesidad de equipo. Ideal para entrenar en casa, de viaje o sin presupuesto. Progresa a variantes más duras con el tiempo.",
  difficulty: "principiante",
  daysPerWeek: 4,
  durationWeeks: "6-8 semanas",
  focus: "Calistenia · resistencia · base de fuerza",
  routines: [
    routine("plan_bw_push", "Push casero", "Lun", "Pecho · Hombros · Tríceps", "🤸", "principiante", [
      block("push_up", 4, "12-15", 60, "Si es fácil, sube los pies."),
      block("pike_push_up", 3, "8-10", 60, "Hombros."),
      block("diamond_push_up", 3, "10-12", 60),
      block("plank_shoulder_tap", 3, "20", 60),
      block("tricep_dips", 3, "10-12", 60, "Usa una silla."),
    ]),
    routine("plan_bw_pull", "Pull casero", "Mié", "Espalda · Bíceps", "🤸", "principiante", [
      block("pull_up", 4, "Al fallo", 120, "Si no puedes, usa una mesa para rows."),
      block("single_arm_row", 3, "10-12", 60, "Con una mochila con libros."),
      block("towel_pull_up", 3, "Al fallo", 90, "Cuelga una toalla de una barra."),
      block("plank", 3, "45s", 60),
      block("reverse_fly", 3, "15", 60, "Con dos botellas de agua."),
    ]),
    routine("plan_bw_legs", "Piernas casero", "Vie", "Cuádriceps · Glúteos · Isquios", "🦵", "principiante", [
      block("squat", 4, "20", 60, "Peso corporal, baja profundo."),
      block("lunge", 4, "12 por lado", 60),
      block("bulgarian_split", 3, "12 por lado", 60, "Pie atrás en silla."),
      block("hip_thrust", 3, "20", 60, "Sin peso, aprieta glúteos."),
      block("calf_raise", 4, "25", 45, "En un escalón."),
    ]),
    routine("plan_bw_cardio", "Cardio + Core", "Sáb", "Quema · resistencia", "🔥", "principiante", [
      block("burpee", 5, "10", 60),
      block("mountain_climber", 4, "30s", 30),
      block("jumping_jack", 4, "40", 30),
      block("high_knees", 4, "30s", 30),
      block("russian_twist", 3, "20 por lado", 45),
      block("plank", 3, "45s", 45),
    ]),
  ],
};

// ============================================================================
// Export
// ============================================================================
export const PLAN_TEMPLATES: PlanTemplate[] = [FULL_BODY, PPL, UPPER_LOWER, BODYWEIGHT];

export const PLAN_BY_ID: Record<string, PlanTemplate> = Object.fromEntries(
  PLAN_TEMPLATES.map((p) => [p.id, p])
);

export function estimatePlanMinutes(plan: PlanTemplate): number {
  return plan.routines.reduce((sum, r) => {
    // Reutiliza la misma fórmula que routineLibrary si está disponible,
    // si no, estima ~5 min por bloque.
    const sets = r.blocks.reduce((s, b) => s + b.sets, 0);
    return sum + Math.round(sets * 4 + r.blocks.length * 3);
  }, 0);
}

export function totalExercisesInPlan(plan: PlanTemplate): number {
  return plan.routines.reduce((s, r) => s + r.blocks.length, 0);
}
