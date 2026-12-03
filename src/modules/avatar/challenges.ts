/**
 * challenges.ts - Retos semanales (lunes a domingo). Se calculan con tus datos de la semana;
 * al completarse dan XP una sola vez. Completar los 4 da un bono de "Semana perfecta".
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

export const CHALLENGES: ChallengeDef[] = [
  { id: "train4", title: "Entrena 4 días", desc: "4 días con entreno esta semana", icon: "barbell", target: 4, xp: 150,
    measure: (s, d) => d.filter((k) => s.trainingDays.has(k)).length },
  { id: "protein5", title: "Proteína en meta", desc: "5 días llegando al 90 % de tu proteína", icon: "nutrition", target: 5, xp: 120,
    measure: (s, d) => s.proteinTarget ? d.filter((k) => (s.protein[k] ?? 0) >= s.proteinTarget! * 0.9).length : 0 },
  { id: "steps5", title: "Camina 8 000 pasos", desc: "5 días con 8 000 pasos o más", icon: "footsteps", target: 5, xp: 100,
    measure: (s, d) => d.filter((k) => (s.steps[k] ?? 0) >= STEPS_GOAL).length },
  { id: "sleep4", title: "Duerme 7 h", desc: "4 noches durmiendo 7 h o más", icon: "moon", target: 4, xp: 100,
    measure: (s, d) => d.filter((k) => (s.sleepH[k] ?? 0) >= SLEEP_GOAL).length }
];

export interface ChallengeResult { def: ChallengeDef; value: number; done: boolean; progress: number }

/** Días de la semana actual (lunes → hoy). */
export function weekDaysSoFar(today: string): string[] {
  const n = dayDiff(weekStart(today), today) + 1;
  return lastNDays(today, n);
}

export function evaluateChallenges(s: Snapshot, today: string): ChallengeResult[] {
  const days = weekDaysSoFar(today);
  return CHALLENGES.map((def) => {
    const value = def.measure(s, days);
    return { def, value, done: value >= def.target, progress: Math.min(1, value / def.target) };
  });
}

/** Días que quedan de la semana (0 = termina hoy). */
export const weekDaysLeft = (today: string): number => 6 - dayDiff(weekStart(today), today);
