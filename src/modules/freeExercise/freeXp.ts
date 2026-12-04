/**
 * freeXp.ts - Fórmula TRANSPARENTE de XP para ejercicios libres (lógica pura, sin imports).
 *
 * Principios:
 *  - Lo que el usuario indica cuenta. No se pide "demostrar" nada.
 *  - Series con peso y repeticiones (metric 'strength') NO suman XP extra aquí: se
 *    guardan como series reales (tabla `sets`) y ya puntúan con la fórmula normal
 *    (2 XP por serie + 1 XP por cada 500 kg de volumen). Así nunca se cuenta dos veces.
 *  - Tiempo / distancia / rondas (sin series) puntúan aquí:
 *        XP = minutos equivalentes (máx. 180 por registro) × factor de esfuerzo
 *  - Tope diario de 150 XP por actividades libres de este tipo (evita inflar rangos
 *    por un dato escrito de más, sin castigar nunca al usuario).
 *  - Cuenta como "día entrenado" si ese día suma ≥ 10 min equivalentes (misión chispa).
 */
import type { FreeEffort, FreeMetric } from "./types";

export const FREE_RULES = {
  minutesCapPerEntry: 180,
  minutesPerKm: 7,        // ≈ ritmo medio caminar/trotar, solo si no se indicó duración
  minutesPerRound: 3,     // una ronda típica (boxeo, circuito)
  dailyXpCap: 150,
  dayThresholdMin: 10,
  effortFactor: { suave: 0.7, moderado: 1, intenso: 1.4 } as Record<FreeEffort, number>
};

/** RPE (1-10) → nivel de esfuerzo. */
export function effortFromRpe(rpe: number): FreeEffort {
  if (rpe >= 8) return "intenso";
  if (rpe >= 5) return "moderado";
  return "suave";
}

export interface XpInput {
  metric: FreeMetric;
  minutes?: number | null;
  distanceKm?: number | null;
  rounds?: number | null;
  sets?: number | null;
  reps?: number | null;
  weightKg?: number | null;
  effort: FreeEffort;
  rpe?: number | null;
}

const pos = (n: number | null | undefined): number => (typeof n === "number" && isFinite(n) && n > 0 ? n : 0);

export function effortOf(a: { effort: FreeEffort; rpe?: number | null }): FreeEffort {
  const r = pos(a.rpe);
  return r > 0 ? effortFromRpe(r) : a.effort;
}

/** Minutos equivalentes de una actividad no-fuerza. La duración indicada manda sobre lo demás. */
export function minutesEquivalent(a: XpInput): number {
  if (a.metric === "strength") return 0;
  const m = pos(a.minutes);
  if (m > 0) return m;
  if (a.metric === "distance") return pos(a.distanceKm) * FREE_RULES.minutesPerKm;
  if (a.metric === "rounds") return pos(a.rounds) * FREE_RULES.minutesPerRound;
  return 0;
}

/** XP que aporta ESTE registro al total libre (strength = 0: ya puntúa por sus series). */
export function entryXp(a: XpInput): number {
  if (a.metric === "strength") return 0;
  const m = Math.min(minutesEquivalent(a), FREE_RULES.minutesCapPerEntry);
  return Math.round(m * FREE_RULES.effortFactor[effortOf(a)]);
}

/** Vista previa para la UI: XP total que verá el usuario al guardar (sin el bono de día). */
export function previewXp(a: XpInput): { xp: number; detail: string } {
  if (a.metric === "strength") {
    const sets = pos(a.sets), reps = pos(a.reps), w = pos(a.weightKg);
    const xp = Math.round(sets * 2 + (sets * reps * w) / 500);
    return { xp, detail: "2 XP por serie + 1 XP por cada 500 kg de volumen" };
  }
  const f = FREE_RULES.effortFactor[effortOf(a)];
  const m = Math.min(minutesEquivalent(a), FREE_RULES.minutesCapPerEntry);
  return {
    xp: Math.round(m * f),
    detail: `${Math.round(m)} min equivalentes × ${f} de esfuerzo (máx. ${FREE_RULES.dailyXpCap} XP libres por día)`
  };
}

export interface FreeDayRow extends XpInput {
  /** 'YYYY-MM-DD' en hora local (lo calcula quien llama). */
  day: string;
}

export interface FreeSummary {
  /** XP libre total ya con el tope diario aplicado. */
  xpTotal: number;
  xpByDay: Record<string, number>;
  minutesByDay: Record<string, number>;
  /** Días que cuentan como entrenados (≥ 10 min equivalentes). */
  days: Set<string>;
}

export function summarizeFree(rows: FreeDayRow[]): FreeSummary {
  const rawXp: Record<string, number> = {};
  const minutesByDay: Record<string, number> = {};
  for (const r of rows) {
    if (r.metric === "strength") continue;
    const m = minutesEquivalent(r);
    if (m <= 0) continue;
    minutesByDay[r.day] = (minutesByDay[r.day] ?? 0) + m;
    rawXp[r.day] = (rawXp[r.day] ?? 0) + entryXp(r);
  }
  const xpByDay: Record<string, number> = {};
  let xpTotal = 0;
  const days = new Set<string>();
  for (const day of Object.keys(rawXp)) {
    const capped = Math.min(rawXp[day], FREE_RULES.dailyXpCap);
    xpByDay[day] = capped;
    xpTotal += capped;
    minutesByDay[day] = Math.round(minutesByDay[day]);
    if (minutesByDay[day] >= FREE_RULES.dayThresholdMin) days.add(day);
  }
  return { xpTotal, xpByDay, minutesByDay, days };
}
