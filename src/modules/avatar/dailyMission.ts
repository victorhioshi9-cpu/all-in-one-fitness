/**
 * dailyMission.ts - "Modo día ocupado": misión diaria escalonada (lógica pura, sin imports).
 *
 * En vez de "todo o nada", cada día tiene tres niveles de cumplimiento:
 *   ⚡ Chispa     10 min  → mantiene tu progreso aunque el día esté complicado   (+5 XP)
 *   💪 Normal     30 min  → una sesión normal                                    (+10 XP)
 *   🔥 Overdrive  60 min  → día de superación                                    (+20 XP)
 *
 * Los minutos del día = series × 2,5 min + minutos de ejercicios libres (tiempo/distancia/rondas).
 * Los niveles se cobran UNA vez por día y nunca se pierden. Cualquier registro cuenta, también
 * los ejercicios libres. No hay castigo por no llegar: es un extra, no una obligación.
 */

export const MINUTES_PER_SET = 2.5;

export type BusyTierId = "chispa" | "normal" | "overdrive";

export interface BusyTier {
  id: BusyTierId;
  label: string;
  minutes: number;
  xp: number;
  /** Ícono de Ionicons. */
  icon: string;
  blurb: string;
}

export const BUSY_TIERS: BusyTier[] = [
  { id: "chispa", label: "Chispa", minutes: 10, xp: 5, icon: "flash", blurb: "10 min mantienen tu progreso" },
  { id: "normal", label: "Normal", minutes: 30, xp: 10, icon: "barbell", blurb: "Una sesión normal" },
  { id: "overdrive", label: "Overdrive", minutes: 60, xp: 20, icon: "flame", blurb: "Día de superación" }
];

/** Clave en `claimed` del nivel cobrado ese día. */
export const busyKey = (day: string, id: BusyTierId): string => `${day}:busy_${id}`;
export const isBusyKey = (key: string): boolean => key.includes(":busy_");

const nn = (n: unknown): number => (typeof n === "number" && isFinite(n) && n > 0 ? n : 0);

export const activeMinutes = (setsToday: number | undefined, freeMinutesToday: number | undefined): number =>
  nn(setsToday) * MINUTES_PER_SET + nn(freeMinutesToday);

export interface BusyProgress {
  minutes: number;
  /** Índice del nivel más alto alcanzado (-1 = ninguno todavía). */
  reached: number;
  next: BusyTier | null;
  /** Minutos que faltan para el siguiente nivel (0 si ya completó todos). */
  toNext: number;
  /** Progreso 0..1 hacia el siguiente nivel (1 si completó todos). */
  pct: number;
  /** XP de nivel que corresponde a hoy (suma de los niveles alcanzados). */
  xpToday: number;
}

export function busyProgress(minutes: number): BusyProgress {
  const m = nn(minutes);
  let reached = -1;
  BUSY_TIERS.forEach((t, i) => { if (m >= t.minutes) reached = i; });
  const next = reached + 1 < BUSY_TIERS.length ? BUSY_TIERS[reached + 1] : null;
  const prevMin = reached >= 0 ? BUSY_TIERS[reached].minutes : 0;
  const pct = next ? Math.min(1, Math.max(0, (m - prevMin) / (next.minutes - prevMin))) : 1;
  const xpToday = BUSY_TIERS.filter((t) => m >= t.minutes).reduce((a, t) => a + t.xp, 0);
  return { minutes: m, reached, next, toNext: next ? Math.max(0, Math.ceil(next.minutes - m)) : 0, pct, xpToday };
}

/** Niveles alcanzados ese día que todavía no se han cobrado. */
export function claimableTiers(minutes: number, day: string, claimed: Record<string, number>): { key: string; tier: BusyTier }[] {
  const m = nn(minutes);
  return BUSY_TIERS.filter((t) => m >= t.minutes && claimed[busyKey(day, t.id)] === undefined)
    .map((t) => ({ key: busyKey(day, t.id), tier: t }));
}

/** 'YYYY-MM-DD' ± días (UTC, sin zonas horarias). */
export function shiftDay(day: string, delta: number): string {
  const [y, mo, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, d + delta)).toISOString().slice(0, 10);
}

/**
 * Quita de `claimed` las claves de misión del día de hace más de `keepDays` días
 * (solo se evalúan hoy y ayer, así que no se pueden volver a cobrar). Mantiene el mapa pequeño.
 */
export function pruneBusyKeys(claimed: Record<string, number>, today: string, keepDays = 7): Record<string, number> {
  const cutoff = shiftDay(today, -keepDays);
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(claimed)) {
    if (isBusyKey(k) && k.slice(0, 10) < cutoff) continue;
    out[k] = v;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Misiones rápidas de 10-15 min ("mantener la chispa"): se abren ya rellenas en Ejercicio libre
// ---------------------------------------------------------------------------
export interface QuickMission {
  id: string;
  title: string;
  sub: string;
  icon: string;
  prefill: {
    name: string;
    metric: "strength" | "duration" | "distance" | "rounds";
    minutes?: number; sets?: number; reps?: number; weightKg?: number;
    effort: "suave" | "moderado" | "intenso";
    attribute: "fuerza" | "resistencia" | "movilidad";
  };
}

export const QUICK_MISSIONS: QuickMission[] = [
  { id: "walk", title: "Caminata rápida", sub: "15 min", icon: "walk",
    prefill: { name: "Caminata rápida", metric: "duration", minutes: 15, effort: "moderado", attribute: "resistencia" } },
  { id: "circuit", title: "Circuito exprés", sub: "10 min", icon: "flash",
    prefill: { name: "Circuito exprés", metric: "duration", minutes: 10, effort: "intenso", attribute: "resistencia" } },
  { id: "pushups", title: "Flexiones 4×15", sub: "~10 min", icon: "barbell",
    prefill: { name: "Flexiones", metric: "strength", sets: 4, reps: 15, weightKg: 0, effort: "moderado", attribute: "fuerza" } },
  { id: "squats", title: "Sentadillas 4×20", sub: "~10 min", icon: "barbell",
    prefill: { name: "Sentadillas", metric: "strength", sets: 4, reps: 20, weightKg: 0, effort: "moderado", attribute: "fuerza" } },
  { id: "mobility", title: "Movilidad", sub: "10 min", icon: "leaf",
    prefill: { name: "Movilidad y estiramiento", metric: "duration", minutes: 10, effort: "suave", attribute: "movilidad" } }
];

/** Minutos de un registro rápido según la regla del día (para comprobar que todos alcanzan la Chispa). */
export const quickMissionMinutes = (q: QuickMission): number =>
  q.prefill.metric === "strength" ? nn(q.prefill.sets) * MINUTES_PER_SET : nn(q.prefill.minutes);
