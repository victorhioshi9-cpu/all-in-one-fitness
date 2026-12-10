/**
 * achievements.ts - Definición y evaluación de logros (puro).
 * Cada logro mide un valor y tiene un objetivo; progreso = valor/objetivo.
 * Qué logros ya se desbloquearon (y cuándo) se guarda aparte (statsRepo.ts).
 */
import type { IconName } from "@/components/Icon";
import { longestRun, type Streak } from "./aggregate";
import { addDays, lastNDays } from "./days";

export type Tier = "bronce" | "plata" | "oro";
export type AchGroup = "Constancia" | "Fuerza" | "Actividad" | "Descanso" | "Nutrición";

export interface Snapshot {
  today: string;
  trainingDays: Set<string>;
  streak: Streak;
  totalVolume: number;
  totalSets: number;
  distinctExercises: number;
  maxExercisesInOneDay: number;
  maxSessionsInWeek: number;
  has1rm: boolean;
  best1rm: number;
  steps: Record<string, number>;
  sleepH: Record<string, number>;
  protein: Record<string, number>;
  proteinTarget: number | null;
  /** Series hechas por día (solo datos de la app, sin Health Connect). */
  setsByDay?: Record<string, number>;
  /** Músculos principales trabajados por día. */
  musclesByDay?: Record<string, string[]>;
  /** XP de ejercicios libres sin series (tiempo/distancia/rondas), con tope diario ya aplicado. */
  freeXp?: number;
  /** Minutos equivalentes de ejercicios libres por día. */
  freeMinutesByDay?: Record<string, number>;
  /** Volumen levantado por día (kg), para temporadas y modo fantasma. */
  volumeByDay?: Record<string, number>;
  /** XP libre por atributo (fuerza / resistencia / movilidad) para los atributos RPG. */
  freeByAttr?: { fuerza: number; resistencia: number; movilidad: number };
}

export interface AchievementDef {
  id: string;
  group: AchGroup;
  tier: Tier;
  title: string;
  desc: string;
  icon: IconName;
  target: number;
  unit?: string;
  /** Valor actual (hacia `target`). */
  measure: (s: Snapshot) => number;
}

const last30 = (s: Snapshot) => lastNDays(s.today, 30);

export const ACHIEVEMENTS: AchievementDef[] = [
  // --- Constancia ---
  { id: "streak_3", group: "Constancia", tier: "bronce", title: "Arrancando", desc: "3 días seguidos entrenando", icon: "flame-outline", target: 3, unit: "días", measure: (s) => s.streak.best },
  { id: "streak_7", group: "Constancia", tier: "plata", title: "Semana de fuego", desc: "7 días seguidos entrenando", icon: "flame", target: 7, unit: "días", measure: (s) => s.streak.best },
  { id: "streak_14", group: "Constancia", tier: "plata", title: "Imparable", desc: "14 días seguidos entrenando", icon: "flame", target: 14, unit: "días", measure: (s) => s.streak.best },
  { id: "streak_30", group: "Constancia", tier: "oro", title: "Hábito de hierro", desc: "30 días seguidos entrenando", icon: "ribbon-outline", target: 30, unit: "días", measure: (s) => s.streak.best },
  { id: "days_1", group: "Constancia", tier: "bronce", title: "Primer paso", desc: "Tu primer día de entreno", icon: "footsteps-outline", target: 1, unit: "días", measure: (s) => s.trainingDays.size },
  { id: "days_10", group: "Constancia", tier: "bronce", title: "10 entrenos", desc: "Entrena 10 días", icon: "calendar-outline", target: 10, unit: "días", measure: (s) => s.trainingDays.size },
  { id: "days_50", group: "Constancia", tier: "plata", title: "50 entrenos", desc: "Entrena 50 días", icon: "calendar", target: 50, unit: "días", measure: (s) => s.trainingDays.size },
  { id: "days_100", group: "Constancia", tier: "oro", title: "Centenario", desc: "Entrena 100 días", icon: "trophy", target: 100, unit: "días", measure: (s) => s.trainingDays.size },
  { id: "week_4", group: "Constancia", tier: "plata", title: "Semana completa", desc: "Entrena 4 días en una misma semana", icon: "checkmark-done-outline", target: 4, unit: "días", measure: (s) => s.maxSessionsInWeek },
  // --- Fuerza ---
  { id: "first_1rm", group: "Fuerza", tier: "bronce", title: "Primer 1RM", desc: "Registra tu primer 1RM estimado", icon: "barbell-outline", target: 1, measure: (s) => (s.has1rm ? 1 : 0) },
  { id: "full_workout", group: "Fuerza", tier: "bronce", title: "Entreno completo", desc: "Haz 4 ejercicios distintos en un mismo día", icon: "list-outline", target: 4, unit: "ejercicios", measure: (s) => s.maxExercisesInOneDay },
  { id: "variety_10", group: "Fuerza", tier: "plata", title: "Variedad", desc: "Practica 10 ejercicios distintos", icon: "shuffle-outline", target: 10, unit: "ejercicios", measure: (s) => s.distinctExercises },
  { id: "sets_100", group: "Fuerza", tier: "bronce", title: "100 series", desc: "Registra 100 series", icon: "layers-outline", target: 100, unit: "series", measure: (s) => s.totalSets },
  { id: "volume_10k", group: "Fuerza", tier: "bronce", title: "10 toneladas", desc: "Mueve 10,000 kg en total", icon: "cube-outline", target: 10000, unit: "kg", measure: (s) => s.totalVolume },
  { id: "volume_100k", group: "Fuerza", tier: "oro", title: "100 toneladas", desc: "Mueve 100,000 kg en total", icon: "cube", target: 100000, unit: "kg", measure: (s) => s.totalVolume },
  // --- Actividad ---
  { id: "steps_10k_5d", group: "Actividad", tier: "plata", title: "Caminante", desc: "10,000 pasos en 5 días (últimos 30)", icon: "walk-outline", target: 5, unit: "días", measure: (s) => last30(s).filter((k) => (s.steps[k] ?? 0) >= 10000).length },
  { id: "steps_10k_15d", group: "Actividad", tier: "oro", title: "Maratonista", desc: "10,000 pasos en 15 días (últimos 30)", icon: "walk", target: 15, unit: "días", measure: (s) => last30(s).filter((k) => (s.steps[k] ?? 0) >= 10000).length },
  // --- Descanso ---
  { id: "sleep_7h_week", group: "Descanso", tier: "plata", title: "Dormilón", desc: "Duerme 7 h o más 7 días seguidos", icon: "moon-outline", target: 7, unit: "días", measure: (s) => longestRun(last30(s), (k) => (s.sleepH[k] ?? 0) >= 7) },
  // --- Nutrición ---
  { id: "protein_7", group: "Nutrición", tier: "plata", title: "Proteína al día", desc: "Llega al 90 % de tu proteína 7 días (últimos 30)", icon: "nutrition-outline", target: 7, unit: "días", measure: (s) => (s.proteinTarget ? last30(s).filter((k) => (s.protein[k] ?? 0) >= s.proteinTarget! * 0.9).length : 0) }
];

export interface AchievementState {
  def: AchievementDef;
  value: number;
  progress: number;     // 0..1
  unlocked: boolean;
  unlockedAt?: number;
}

export function evaluateAchievements(s: Snapshot, stored: Record<string, number> = {}): AchievementState[] {
  return ACHIEVEMENTS.map((def) => {
    const value = def.measure(s);
    const reached = value >= def.target;
    const unlockedAt = stored[def.id];
    return {
      def, value,
      progress: Math.max(0, Math.min(1, value / def.target)),
      // Un logro ya obtenido no se pierde aunque el dato baje (p. ej. ventana de 30 días).
      unlocked: reached || unlockedAt !== undefined,
      unlockedAt
    };
  });
}

/** Logros que se cumplen ahora y aún no están guardados. */
export function newlyReached(states: AchievementState[], stored: Record<string, number>): AchievementDef[] {
  return states.filter((a) => a.unlocked && stored[a.def.id] === undefined).map((a) => a.def);
}

export { addDays };
