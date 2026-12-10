/**
 * progression.ts - Temporadas, modo fantasma y logros situacionales (lógica pura, sin imports de runtime).
 *
 *  · TEMPORADAS de 28 días (4 semanas, de lunes a domingo, iguales para todos): tablero renovado cada
 *    ciclo con resumen al cierre. El rango es permanente: la temporada NO lo toca.
 *  · MODO FANTASMA: tu semana actual contra tu propio historial de hace 2-4 semanas. Nunca se compara
 *    con otras personas y nunca castiga: si bajaste, es "semana de recarga".
 *  · REGRESO TRAS UNA PAUSA: volver a entrenar después de ≥ 7 días de descanso se celebra (+25 XP).
 */
import type { FrameLook } from "./frames";

const MS_DAY = 86_400_000;
const nn = (n: unknown): number => (typeof n === "number" && isFinite(n) && n > 0 ? n : 0);

// ---------------------------------------------------------------------------
// Fechas ('YYYY-MM-DD', UTC, sin zonas horarias)
// ---------------------------------------------------------------------------
export const dayNumber = (day: string): number => {
  const [y, m, d] = day.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / MS_DAY);
};
export const shiftDay = (day: string, delta: number): string => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
};
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const fmtDM = (day: string): string => `${parseInt(day.slice(8, 10), 10)} ${MONTHS[parseInt(day.slice(5, 7), 10) - 1]}`;

// ---------------------------------------------------------------------------
// Claves de bonos dentro de `claimed` (todas empiezan por 'YYYY-MM-DD:')
// ---------------------------------------------------------------------------
export const COMEBACK_XP = 25;
export const SEASON_COMPLETE_XP = 100;
export const comebackKey = (day: string): string => `${day}:comeback`;
export const seasonKey = (startDay: string): string => `${startDay}:season`;
/** Bonos que NO son retos semanales (misión del día, regreso, temporada). */
export const isBonusKey = (key: string): boolean =>
  key.includes(":busy_") || key.endsWith(":comeback") || key.endsWith(":season");

// ---------------------------------------------------------------------------
// Temporadas
// ---------------------------------------------------------------------------
export const SEASON_DAYS = 28;
/** Lunes de arranque de la temporada 1. Todas las temporadas empiezan en lunes. */
export const SEASON_ANCHOR = "2026-01-05";
/** Meta de la temporada: 12 días entrenados de 28 (≈ 3 de cada 7). */
export const SEASON_GOAL_DAYS = 12;

export const seasonIndexOf = (day: string): number =>
  Math.max(0, Math.floor((dayNumber(day) - dayNumber(SEASON_ANCHOR)) / SEASON_DAYS));
export const seasonStart = (index: number): string => shiftDay(SEASON_ANCHOR, index * SEASON_DAYS);
export const seasonEnd = (index: number): string => shiftDay(seasonStart(index), SEASON_DAYS - 1);

/**
 * Días tras el cierre de una temporada en los que, en la PRIMERA sincronización, todavía se resume
 * (así quien instala justo después de un cierre lo ve, sin recibir una avalancha de avisos antiguos).
 */
export const SEASON_GRACE_DAYS = 7;
export const closedRecently = (today: string, index: number): boolean => {
  const d = dayNumber(today) - dayNumber(seasonEnd(index));
  return d >= 1 && d <= SEASON_GRACE_DAYS;
};

export interface SeasonInfo {
  index: number;
  /** Número visible (1, 2, 3…). */
  number: number;
  start: string;
  end: string;
  /** Día dentro de la temporada, 1..28. */
  dayOfSeason: number;
  daysLeft: number;
  label: string;
  rangeLabel: string;
}

export function seasonInfo(today: string): SeasonInfo {
  const index = seasonIndexOf(today);
  const start = seasonStart(index), end = seasonEnd(index);
  const dayOfSeason = Math.min(SEASON_DAYS, Math.max(1, dayNumber(today) - dayNumber(start) + 1));
  return {
    index, number: index + 1, start, end, dayOfSeason, daysLeft: SEASON_DAYS - dayOfSeason,
    label: `Temporada ${index + 1}`, rangeLabel: `${fmtDM(start)} – ${fmtDM(end)}`
  };
}

export interface SeasonData {
  trainingDays?: Iterable<string>;
  setsByDay?: Record<string, number>;
  volumeByDay?: Record<string, number>;
  /** Minutos de ejercicios libres por día. */
  minutesByDay?: Record<string, number>;
  claimed?: Record<string, number>;
}

export interface SeasonSummary {
  index: number;
  number: number;
  start: string;
  end: string;
  daysTrained: number;
  goalDays: number;
  completed: boolean;
  sets: number;
  volumeKg: number;
  /** Minutos activos: series × 2,5 + ejercicios libres. */
  minutes: number;
  /** Racha más larga dentro de la temporada. */
  bestRun: number;
  /** Retos semanales cobrados. */
  challenges: number;
  perfectWeeks: number;
  /** XP de retos semanales y semanas perfectas ganado en la temporada. */
  challengeXp: number;
}

export function summarizeSeason(index: number, data: SeasonData): SeasonSummary {
  const start = seasonStart(index), end = seasonEnd(index);
  const inWin = (d: string) => d >= start && d <= end;
  const days = Array.from(data.trainingDays ?? []).filter(inWin).sort();
  let sets = 0, volume = 0, free = 0;
  for (const [d, v] of Object.entries(data.setsByDay ?? {})) if (inWin(d)) sets += nn(v);
  for (const [d, v] of Object.entries(data.volumeByDay ?? {})) if (inWin(d)) volume += nn(v);
  for (const [d, v] of Object.entries(data.minutesByDay ?? {})) if (inWin(d)) free += nn(v);

  let bestRun = 0, run = 0, prev: string | null = null;
  for (const d of days) {
    run = prev !== null && dayNumber(d) - dayNumber(prev) === 1 ? run + 1 : 1;
    if (run > bestRun) bestRun = run;
    prev = d;
  }

  let challenges = 0, perfectWeeks = 0, challengeXp = 0;
  for (const [k, v] of Object.entries(data.claimed ?? {})) {
    if (!inWin(k.slice(0, 10))) continue;
    if (k.endsWith(":perfect")) { perfectWeeks++; challengeXp += nn(v); }
    else if (!isBonusKey(k)) { challenges++; challengeXp += nn(v); }
  }
  return {
    index, number: index + 1, start, end, daysTrained: days.length, goalDays: SEASON_GOAL_DAYS,
    completed: days.length >= SEASON_GOAL_DAYS, sets, volumeKg: Math.round(volume),
    minutes: Math.round(sets * 2.5 + free), bestRun, challenges, perfectWeeks, challengeXp
  };
}

// ---------------------------------------------------------------------------
// Marcos de temporada: cosméticos aparte, no tocan la escalera de rangos
// ---------------------------------------------------------------------------
export type SeasonFrame = FrameLook & { needs: number };

export const SEASON_FRAMES: SeasonFrame[] = [
  { id: "season_1", label: "Temp. I", needs: 1, rings: ["#5eead4", "#14b8a6"], glow: "#2dd4bf", gem: false, animated: false },
  { id: "season_3", label: "Temp. III", needs: 3, rings: ["#7dd3fc", "#818cf8"], glow: "#818cf8", gem: false, animated: false },
  { id: "season_6", label: "Temp. VI", needs: 6, rings: ["#e879f9", "#a78bfa", "#f472b6"], glow: "#e879f9", gem: true, badge: "mci:star-four-points", animated: true },
  { id: "season_12", label: "Temp. XII", needs: 12, rings: ["#fde047", "#fb923c", "#f43f5e", "#a78bfa"], glow: "#fb923c", gem: true, badge: "mci:trophy", animated: true }
];

export const seasonFrameById = (id: string): SeasonFrame | undefined => SEASON_FRAMES.find((f) => f.id === id);
export const isSeasonFrameUnlocked = (f: SeasonFrame, seasonsCompleted: number): boolean => seasonsCompleted >= f.needs;

// ---------------------------------------------------------------------------
// Regreso tras una pausa
// ---------------------------------------------------------------------------
export const COMEBACK_MIN_REST_DAYS = 7;

/**
 * Si hoy entrenaste y antes de hoy habías descansado ≥ 7 días seguidos, devuelve cuántos.
 * Nunca castiga la pausa: solo celebra la vuelta.
 */
export function detectComeback(trainingDays: Iterable<string>, today: string): { restDays: number } | null {
  const all = new Set(trainingDays);
  if (!all.has(today)) return null;
  let prev: string | null = null;
  for (const d of all) if (d < today && (prev === null || d > prev)) prev = d;
  if (prev === null) return null;
  const rest = dayNumber(today) - dayNumber(prev) - 1;
  return rest >= COMEBACK_MIN_REST_DAYS ? { restDays: rest } : null;
}

// ---------------------------------------------------------------------------
// Modo fantasma: tú contra tu yo de hace 2-4 semanas
// ---------------------------------------------------------------------------
export interface GhostInput {
  today: string;
  trainingDays?: Iterable<string>;
  setsByDay?: Record<string, number>;
  volumeByDay?: Record<string, number>;
  minutesByDay?: Record<string, number>;
}

export type GhostMetricId = "days" | "sets" | "volume" | "minutes";
export type GhostState = "up" | "same" | "down";

export interface GhostMetric {
  id: GhostMetricId;
  label: string;
  unit: string;
  now: number;
  /** Promedio de las ventanas de hace 2, 3 y 4 semanas. */
  ghost: number;
  /** Variación %, null si el fantasma estaba en 0. */
  deltaPct: number | null;
  state: GhostState;
}

export type GhostTone = "new" | "up" | "even" | "recharge";

export interface GhostResult {
  hasHistory: boolean;
  metrics: GhostMetric[];
  ups: number;
  best: GhostMetric | null;
  tone: GhostTone;
  headline: string;
}

export const GHOST_WEEKS_AGO = [2, 3, 4] as const;
const GHOST_SAME_BAND = 5; // ±5 % se considera "parejo"

const windowDays = (today: string, weeksAgo: number): string[] =>
  Array.from({ length: 7 }, (_, i) => shiftDay(today, -6 - 7 * weeksAgo + i));

function windowTotals(days: string[], i: GhostInput, daySet: Set<string>) {
  let sets = 0, volume = 0, free = 0, trained = 0;
  for (const d of days) {
    if (daySet.has(d)) trained++;
    sets += nn(i.setsByDay?.[d]); volume += nn(i.volumeByDay?.[d]); free += nn(i.minutesByDay?.[d]);
  }
  return { days: trained, sets, volume, minutes: sets * 2.5 + free };
}

const stateOf = (now: number, ghost: number): GhostState => {
  if (ghost <= 0) return now > 0 ? "up" : "same";
  const pct = ((now - ghost) / ghost) * 100;
  return pct >= GHOST_SAME_BAND ? "up" : pct <= -GHOST_SAME_BAND ? "down" : "same";
};

export function compareGhost(i: GhostInput): GhostResult {
  const daySet = new Set(i.trainingDays ?? []);
  const now = windowTotals(windowDays(i.today, 0), i, daySet);
  const past = GHOST_WEEKS_AGO.map((k) => windowTotals(windowDays(i.today, k), i, daySet));
  const avg = (key: keyof typeof now): number => past.reduce((a, w) => a + w[key], 0) / past.length;
  const hasHistory = past.some((w) => w.days > 0 || w.sets > 0 || w.minutes > 0);

  const defs: { id: GhostMetricId; label: string; unit: string }[] = [
    { id: "days", label: "Días entrenados", unit: "" },
    { id: "sets", label: "Series", unit: "" },
    { id: "volume", label: "Volumen", unit: "kg" },
    { id: "minutes", label: "Minutos activos", unit: "min" }
  ];
  const metrics: GhostMetric[] = defs.map((d) => {
    const n = Math.round(now[d.id] * 10) / 10, g = Math.round(avg(d.id) * 10) / 10;
    return {
      ...d, now: n, ghost: g,
      deltaPct: g > 0 ? Math.round(((n - g) / g) * 100) : null,
      state: stateOf(n, g)
    };
  });
  const ups = metrics.filter((m) => m.state === "up").length;
  const downs = metrics.filter((m) => m.state === "down").length;
  const upMetrics = metrics.filter((m) => m.state === "up");
  const best = upMetrics.length
    ? upMetrics.slice().sort((a, b) => (b.deltaPct ?? Infinity) - (a.deltaPct ?? Infinity))[0]
    : null;

  let tone: GhostTone, headline: string;
  if (!hasHistory) {
    tone = "new";
    headline = "Aún no hay historial de hace 2-4 semanas. Hoy empiezas a construir tu yo fantasma.";
  } else if (ups >= 2) {
    tone = "up";
    headline = "¡Estás superando a tu yo de hace 2-4 semanas!";
  } else if (downs >= 3 && ups === 0) {
    tone = "recharge";
    headline = "Semana de recarga: tu yo anterior rindió más, pero tu rango no baja. 10 minutos hoy te devuelven el ritmo.";
  } else {
    tone = "even";
    headline = "Vas a la par de tu yo de hace unas semanas. Un empujoncito y lo superas.";
  }
  return { hasHistory, metrics, ups, best, tone, headline };
}
