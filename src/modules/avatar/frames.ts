/**
 * frames.ts - Marcos de foto de perfil por CONSTANCIA (racha de entrenamiento).
 *
 * OJO: el RANGO (Hierro → Titán, con subrangos) es otra escalera y vive en ranks.ts: sale de la
 * XP acumulada y nunca baja. Estos marcos de constancia son un extra que sí depende de la racha.
 *
 * Constancia = días del periodo de entrenamiento continuo actual. El periodo se
 * rompe si pasan más de MAX_GAP_DAYS días sin entrenar (descansar 1-2 días no lo rompe).
 *
 *   Constancia 30  ≥ 30 días  (id interno: bronze)
 *   Constancia 45  ≥ 45 días  (silver)
 *   Constancia 60  ≥ 60 días  (gold)
 *   Constancia 75  ≥ 75 días  (diamond)
 *   Constancia 90  ≥ 90 días  (platinum)
 * (Los ids internos no cambian, así que lo que cada usuario eligió sigue siendo válido.)
 */
import { addDays, dayDiff } from "@/modules/stats/days";

export type FrameId = "none" | "bronze" | "silver" | "gold" | "diamond" | "platinum";

/** Aspecto de un marco (lo usan los marcos por constancia y los de evento). */
export interface FrameLook {
  id: string;
  label: string;
  /** Anillos de afuera hacia adentro. */
  rings: string[];
  glow: string;
  /** Insignia en la esquina (gema u otro icono). */
  gem: boolean;
  /** Icono MDI de la insignia (por defecto una gema). */
  badge?: string;
  /** Brillo giratorio + halo pulsante. */
  animated: boolean;
  /** Solo marcos de rango "vivos": subrango (3 = III, 2 = II, 1 = I) para la insignia. */
  sub?: 1 | 2 | 3;
}

export interface FrameTier extends FrameLook {
  id: Exclude<FrameId, "none">;
  minDays: number;
}

export const MAX_GAP_DAYS = 7;

export const FRAME_TIERS: FrameTier[] = [
  { id: "bronze",   label: "Constancia 30", minDays: 30, rings: ["#cd7f32", "#8c5a2b"],                       glow: "#cd7f32", gem: false, animated: false },
  { id: "silver",   label: "Constancia 45", minDays: 45, rings: ["#f3f4f6", "#9ca3af"],                       glow: "#d1d5db", gem: false, animated: false },
  { id: "gold",     label: "Constancia 60", minDays: 60, rings: ["#fde047", "#f2b230", "#b7791f"],            glow: "#facc15", gem: false, animated: false },
  { id: "diamond",  label: "Constancia 75", minDays: 75, rings: ["#a5f3fc", "#38bdf8", "#67e8f9"],            glow: "#22d3ee", gem: true, animated: true },
  { id: "platinum", label: "Constancia 90", minDays: 90, rings: ["#ffffff", "#c4b5fd", "#67e8f9", "#e5e7eb"], glow: "#a78bfa", gem: true, animated: true }
];

export const tierById = (id: FrameId): FrameTier | null =>
  FRAME_TIERS.find((t) => t.id === id) ?? null;

/** Días del periodo de entrenamiento continuo actual (0 si lleva más de MAX_GAP_DAYS parado). */
export function consistencyDays(trainingDays: Set<string>, today: string): number {
  if (trainingDays.size === 0) return 0;
  const sorted = Array.from(trainingDays).sort();
  const last = sorted[sorted.length - 1];
  if (dayDiff(last, today) > MAX_GAP_DAYS) return 0;
  let start = last;
  for (let i = sorted.length - 2; i >= 0; i--) {
    if (dayDiff(sorted[i], start) > MAX_GAP_DAYS) break;
    start = sorted[i];
  }
  return dayDiff(start, today) + 1;
}

/** Marco más alto desbloqueado con esos días. */
export function tierForDays(days: number): FrameTier | null {
  let out: FrameTier | null = null;
  for (const t of FRAME_TIERS) if (days >= t.minDays) out = t;
  return out;
}

/** Siguiente marco por desbloquear y días que faltan. */
export function nextTier(days: number): { tier: FrameTier; remaining: number } | null {
  const t = FRAME_TIERS.find((x) => days < x.minDays);
  return t ? { tier: t, remaining: t.minDays - days } : null;
}

export { addDays };
