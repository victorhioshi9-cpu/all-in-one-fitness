/**
 * attributes.ts - Atributos tipo RPG (lógica pura, sin imports).
 *
 * Además del nivel general, tres frentes de progreso separados para que siempre
 * haya algo que sube, entrenes lo que entrenes:
 *
 *   Fuerza       = 2 por serie + 1 por cada 500 kg de volumen (+ actividades libres marcadas como fuerza)
 *   Resistencia  = 2 por cada 1.000 pasos al día (máx. 30/día) + cardio libre (tiempo/distancia/rondas)
 *   Disciplina   = 20 por día entrenado + 5 por día de mejor racha + 10 por reto semanal
 *                  + 60 por semana perfecta + movilidad libre
 *
 * Cada atributo tiene su propio nivel (curva 40·n·(n−1)). Como el XP y el rango, nunca bajan:
 * el store guarda el máximo alcanzado.
 */

export type AttrId = "fuerza" | "resistencia" | "disciplina";

export interface AttrDef {
  id: AttrId;
  label: string;
  /** Nombre de ícono de Ionicons. */
  icon: string;
  /** Qué lo sube (texto de ayuda). */
  hint: string;
  /** Qué mostrar si todavía está en 0. */
  empty: string;
}

export const ATTRS: AttrDef[] = [
  { id: "fuerza", label: "Fuerza", icon: "barbell",
    hint: "Series y volumen levantado", empty: "Registra series para subirla" },
  { id: "resistencia", label: "Resistencia", icon: "walk",
    hint: "Pasos y cardio", empty: "Registra cardio o conecta Health Connect" },
  { id: "disciplina", label: "Disciplina", icon: "flame",
    hint: "Días entrenados y retos", empty: "Entrena un día para empezar" }
];

export const STEPS_PTS_PER_1000 = 2;
export const STEPS_PTS_DAILY_CAP = 30;

export interface AttrInput {
  totalSets: number;
  totalVolume: number;
  /** Pasos por día (Health Connect), 'YYYY-MM-DD' → pasos. */
  steps: Record<string, number>;
  trainingDays: number;
  bestStreak: number;
  perfectWeeks: number;
  /** Retos semanales cobrados (sin contar semanas perfectas ni misiones del día). */
  challengesDone: number;
  /** XP de ejercicios libres por atributo (ya con el tope diario aplicado). */
  free?: { fuerza: number; resistencia: number; movilidad: number };
}

export type AttrPoints = Record<AttrId, number>;
export const ZERO_ATTRS: AttrPoints = { fuerza: 0, resistencia: 0, disciplina: 0 };

const nn = (n: unknown): number => (typeof n === "number" && isFinite(n) && n > 0 ? n : 0);

export function stepsPoints(steps: Record<string, number>): number {
  let pts = 0;
  for (const v of Object.values(steps ?? {})) {
    pts += Math.min(STEPS_PTS_DAILY_CAP, Math.floor(nn(v) / 1000) * STEPS_PTS_PER_1000);
  }
  return pts;
}

export function computeAttributePoints(i: AttrInput): AttrPoints {
  const f = i.free ?? { fuerza: 0, resistencia: 0, movilidad: 0 };
  return {
    fuerza: Math.round(nn(i.totalSets) * 2 + Math.floor(nn(i.totalVolume) / 500) + nn(f.fuerza)),
    resistencia: Math.round(stepsPoints(i.steps) + nn(f.resistencia)),
    disciplina: Math.round(
      nn(i.trainingDays) * 20 + nn(i.bestStreak) * 5 + nn(i.challengesDone) * 10 + nn(i.perfectWeeks) * 60 + nn(f.movilidad)
    )
  };
}

/** Máximo por atributo: el progreso solo avanza. */
export function maxAttrs(a: Partial<AttrPoints> | undefined, b: Partial<AttrPoints> | undefined): AttrPoints {
  return {
    fuerza: Math.max(nn(a?.fuerza), nn(b?.fuerza)),
    resistencia: Math.max(nn(a?.resistencia), nn(b?.resistencia)),
    disciplina: Math.max(nn(a?.disciplina), nn(b?.disciplina))
  };
}

// ---------------------------------------------------------------------------
// Nivel de un atributo: puntos mínimos del nivel n = 40·n·(n−1)
// ---------------------------------------------------------------------------
export const pointsForLevel = (level: number): number => 40 * level * (level - 1);

export interface AttrLevel {
  level: number;
  points: number;
  /** Puntos dentro del nivel actual. */
  into: number;
  /** Puntos que pide el nivel actual para pasar al siguiente. */
  span: number;
  toNext: number;
  /** 0..1 */
  pct: number;
}

export function attrLevel(points: number): AttrLevel {
  const p = nn(points);
  let level = Math.max(1, Math.floor((1 + Math.sqrt(1 + p / 10)) / 2));
  while (pointsForLevel(level + 1) <= p) level++;
  while (level > 1 && pointsForLevel(level) > p) level--;
  const lo = pointsForLevel(level), hi = pointsForLevel(level + 1);
  return { level, points: p, into: p - lo, span: hi - lo, toNext: hi - p, pct: Math.min(1, Math.max(0, (p - lo) / (hi - lo))) };
}
