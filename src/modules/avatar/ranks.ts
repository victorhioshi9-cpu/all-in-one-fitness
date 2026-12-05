/**
 * ranks.ts - Escalera de rangos de TITAN WARRIOR (lógica pura, sin imports de runtime).
 *
 * 6 rangos principales × 3 subrangos (III → II → I) = 18 escalones, por XP ACUMULADA:
 *   Hierro · Bronce · Plata · Oro · Platino · Titán
 *
 * Reglas de diseño:
 *  - NUNCA se baja de rango por faltar días: el rango sale del XP más alto alcanzado (xpPeak).
 *  - El rango no depende de rachas (las rachas viven en los marcos de "constancia").
 *  - Escalones iniciales frecuentes (primeras semanas) y altos exigentes (meses de trabajo).
 */
import type { FrameLook } from "./frames";

export const RANK_NAMES = ["Hierro", "Bronce", "Plata", "Oro", "Platino", "Titán"] as const;
export const SUB_LABELS = ["III", "II", "I"] as const; // sub 3 = III (más bajo) … sub 1 = I (más alto)

/** XP acumulada mínima de cada uno de los 18 escalones (índice 0 = Hierro III). */
export const RANK_XP: readonly number[] = [
  0, 250, 500,            // Hierro  III · II · I
  800, 1400, 2000,        // Bronce
  2800, 4200, 5600,       // Plata
  7500, 10000, 12500,     // Oro
  16000, 21000, 26000,    // Platino
  32000, 40000, 50000     // Titán
];

export const RANK_COUNT = RANK_XP.length; // 18
export const MAX_RANK_INDEX = RANK_COUNT - 1;

export const mainOf = (index: number): number => Math.floor(index / 3);
/** 3 = III, 2 = II, 1 = I */
export const subOf = (index: number): 1 | 2 | 3 => (3 - (index % 3)) as 1 | 2 | 3;

export const rankName = (index: number): string =>
  `${RANK_NAMES[mainOf(index)]} ${SUB_LABELS[index % 3]}`;

/** Índice (0-17) del escalón alcanzado con esa XP. */
export function rankIndexForXp(xp: number): number {
  const v = Number.isFinite(xp) ? xp : 0;
  let idx = 0;
  for (let i = 0; i < RANK_COUNT; i++) if (v >= RANK_XP[i]) idx = i;
  return idx;
}

export interface RankInfo {
  index: number;
  main: number;
  sub: 1 | 2 | 3;
  name: string;          // "Plata II"
  mainName: string;      // "Plata"
  minXp: number;
  nextIndex: number | null;
  nextName: string | null;
  nextMinXp: number | null;
  /** Progreso dentro del escalón actual, 0..1 (1 si es el máximo). */
  pct: number;
  toNext: number | null;
  isMax: boolean;
}

export function rankInfo(xp: number, floorIndex = 0): RankInfo {
  // floorIndex = rango más alto ya alcanzado: garantiza que nunca se muestre uno menor.
  const index = Math.max(rankIndexForXp(xp), Math.min(Math.max(floorIndex, 0), MAX_RANK_INDEX));
  const isMax = index >= MAX_RANK_INDEX;
  const minXp = RANK_XP[index];
  const nextIndex = isMax ? null : index + 1;
  const nextMinXp = nextIndex === null ? null : RANK_XP[nextIndex];
  const v = Math.max(0, Number.isFinite(xp) ? xp : 0);
  const pct = nextMinXp === null ? 1 : Math.min(1, Math.max(0, (v - minXp) / (nextMinXp - minXp)));
  return {
    index, main: mainOf(index), sub: subOf(index), name: rankName(index), mainName: RANK_NAMES[mainOf(index)],
    minXp, nextIndex, nextName: nextIndex === null ? null : rankName(nextIndex), nextMinXp, pct,
    toNext: nextMinXp === null ? null : Math.max(0, nextMinXp - v), isMax
  };
}

// ---------------------------------------------------------------------------
// Aspecto de los marcos de rango (colores de marca: negro cálido, dorado, carmesí)
// ---------------------------------------------------------------------------
interface MainLook { slug: string; rings: string[]; glow: string; gem: boolean; badge?: string; animated: boolean }

const MAIN_LOOKS: MainLook[] = [
  { slug: "hierro",  rings: ["#b4bcc4", "#6b7280"],                         glow: "#9ca3af", gem: false, animated: false },
  { slug: "bronce",  rings: ["#cd7f32", "#8c5a2b"],                         glow: "#cd7f32", gem: false, animated: false },
  { slug: "plata",   rings: ["#f3f4f6", "#9ca3af"],                         glow: "#d1d5db", gem: false, animated: false },
  { slug: "oro",     rings: ["#fde047", "#f2b230", "#b7791f"],              glow: "#facc15", gem: false, animated: false },
  { slug: "platino", rings: ["#ffffff", "#a5b4fc", "#67e8f9", "#e5e7eb"],   glow: "#a5b4fc", gem: true, badge: "mci:diamond-stone", animated: true },
  { slug: "titan",   rings: ["#fde047", "#e0192a", "#c8141f", "#f2b230"],   glow: "#e0192a", gem: true, badge: "mci:shield-star",   animated: true }
];

export const rankFrameId = (main: number): string => `rank_${MAIN_LOOKS[main].slug}`;

/** ¿Es el id de un marco de rango? Devuelve el índice del rango principal (0-5) o -1. */
export function mainFromFrameId(id: string): number {
  return MAIN_LOOKS.findIndex((m) => `rank_${m.slug}` === id);
}

/**
 * Marco de un rango principal.
 *  - `sub` definido  → el marco "vivo" del usuario: muestra la insignia III/II/I.
 *  - `sub` indefinido → versión limpia (selector de marcos).
 */
export function rankLook(main: number, sub?: 1 | 2 | 3): FrameLook {
  const m = MAIN_LOOKS[Math.min(Math.max(main, 0), MAIN_LOOKS.length - 1)];
  const mm = Math.min(Math.max(main, 0), MAIN_LOOKS.length - 1);
  return {
    id: `rank_${m.slug}`,
    label: sub ? `${RANK_NAMES[mm]} ${SUB_LABELS[3 - sub]}` : RANK_NAMES[mm],
    rings: m.rings, glow: m.glow, gem: m.gem, badge: m.badge, animated: m.animated,
    ...(sub ? { sub } : {})
  };
}

/** Marco del escalón exacto (con insignia de subrango). */
export const rankLookForIndex = (index: number): FrameLook => rankLook(mainOf(index), subOf(index));

/** ¿Este marco de rango principal está desbloqueado dado el rango más alto alcanzado? */
export const isMainUnlocked = (main: number, peakIndex: number): boolean => main <= mainOf(peakIndex);
