/**
 * challenges.ts - Retos semanales (lunes a domingo). Se calculan con tus datos de la semana;
 * al completarse dan XP una sola vez. Completar todos los de la semana da el bono de "Semana perfecta".
 *
 * NO dependen de Health Connect salvo los de pasos y sueño, que solo aparecen si el usuario
 * ya tiene esos datos. Los demás usan solo lo que registra la propia app (entrenos y comidas):
 *   Siempre:   Entrena 4 días · Acumula 60 series
 *   Nutrición: Proteína en meta (si hay perfil con meta) o, si no, Registra tu comida 5 días
 *   Extra:     Pasos y/o Sueño si hay datos de Health Connect; si no hay ninguno, Entrena 5 músculos distintos
 */
import type { IconName } from "@/components/Icon";
import type { Snapshot } from "@/modules/stats/achievements";
import { weekStart, lastNDays, dayDiff } from "@/modules/stats/days";

export interface ChallengeDef {
  id: string;
  title: string;
  desc: string;
  icon: IconName;
  target: number;
  xp: number;
  measure: (s: Snapshot, days: string[]) => number;
}

export const PERFECT_WEEK_XP = 200;
const STEPS_GOAL = 8000;
const SLEEP_GOAL = 7;

const TRAIN4: ChallengeDef = {
  id: "train4", title: "Entrena 4 días", desc: "4 días con entreno esta semana", icon: "barbell", target: 4, xp: 150,
  measure: (s, d) => d.filter((k) => s.trainingDays.has(k)).length
};
const SETS60: ChallengeDef = {
  id: "sets60", title: "Acumula 60 series", desc: "60 series entre todos tus entrenos", icon: "flash", target: 60, xp: 120,
  measure: (s, d) => d.reduce((a, k) => a + (s.setsByDay?.[k] ?? 0), 0)
};
const PROTEIN5: ChallengeDef = {
  id: "protein5", title: "Proteína en meta", desc: "5 días llegando al 90 % de tu proteína", icon: "nutrition", target: 5, xp: 120,
  measure: (s, d) => s.proteinTarget ? d.filter((k) => (s.protein[k] ?? 0) >= s.proteinTarget! * 0.9).length : 0
};
const LOG5: ChallengeDef = {
  id: "log5", title: "Registra tu comida", desc: "5 días con comidas registradas", icon: "restaurant-outline", target: 5, xp: 100,
  measure: (s, d) => d.filter((k) => (s.protein[k] ?? 0) > 0).length
};
const STEPS5: ChallengeDef = {
  id: "steps5", title: "Camina 8 000 pasos", desc: "5 días con 8 000 pasos o más", icon: "footsteps", target: 5, xp: 100,
  measure: (s, d) => d.filter((k) => (s.steps[k] ?? 0) >= STEPS_GOAL).length
};
const SLEEP4: ChallengeDef = {
  id: "sleep4", title: "Duerme 7 h", desc: "4 noches durmiendo 7 h o más", icon: "moon", target: 4, xp: 100,
  measure: (s, d) => d.filter((k) => (s.sleepH[k] ?? 0) >= SLEEP_GOAL).length
};
const MUSCLES5: ChallengeDef = {
  id: "muscles5", title: "Entrena 5 músculos", desc: "5 grupos musculares distintos", icon: "body", target: 5, xp: 100,
  measure: (s, d) => new Set(d.flatMap((k) => s.musclesByDay?.[k] ?? [])).size
};

export const hasStepsData = (s: Snapshot): boolean => Object.keys(s.steps).length > 0;
export const hasSleepData = (s: Snapshot): boolean => Object.keys(s.sleepH).length > 0;

/** Retos de esta semana según los datos que el usuario realmente tiene. */
export function challengesFor(s: Snapshot): ChallengeDef[] {
  const list: ChallengeDef[] = [TRAIN4, SETS60, s.proteinTarget ? PROTEIN5 : LOG5];
  const steps = hasStepsData(s), sleep = hasSleepData(s);
  if (steps) list.push(STEPS5);
  if (sleep) list.push(SLEEP4);
  if (!steps && !sleep) list.push(MUSCLES5);
  return list;
}

export interface ChallengeResult { def: ChallengeDef; value: number; done: boolean; progress: number }

/** Días de la semana actual (lunes → hoy). */
export function weekDaysSoFar(today: string): string[] {
  const n = dayDiff(weekStart(today), today) + 1;
  return lastNDays(today, n);
}

export function evaluateChallenges(s: Snapshot, today: string): ChallengeResult[] {
  const days = weekDaysSoFar(today);
  return challengesFor(s).map((def) => {
    const value = def.measure(s, days);
    return { def, value, done: value >= def.target, progress: Math.min(1, value / def.target) };
  });
}

/** Días que quedan de la semana (0 = termina hoy). */
export const weekDaysLeft = (today: string): number => 6 - dayDiff(weekStart(today), today);
