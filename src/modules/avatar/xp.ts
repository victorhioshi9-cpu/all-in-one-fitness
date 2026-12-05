/**
 * xp.ts - XP y niveles. El XP "base" se calcula de tus datos. Si borras datos puede bajar, pero el
 * perfil guarda el XP máximo alcanzado (xpPeak, ver avatarStore): ni el nivel ni el rango retroceden.
 *   50 por día entrenado + 2 por serie + 1 por cada 500 kg de volumen + 5 por cada día de tu mejor racha.
 * A eso se suma el XP de retos semanales (guardado aparte).
 * Nivel n empieza en 50·n·(n-1) XP: 0, 100, 300, 600, 1000, 1500, 2100…
 */
import type { Snapshot } from "@/modules/stats/achievements";

export const xpForLevel = (n: number): number => 50 * n * (n - 1);

export function derivedXp(s: Snapshot): number {
  return s.trainingDays.size * 50 + s.totalSets * 2 + Math.floor(s.totalVolume / 500) + s.streak.best * 5 + (s.freeXp ?? 0);
}

export interface LevelInfo { level: number; cur: number; next: number; pct: number; toNext: number }

export function levelInfo(xp: number): LevelInfo {
  let n = 1;
  while (xpForLevel(n + 1) <= xp) n++;
  const cur = xpForLevel(n), next = xpForLevel(n + 1);
  return { level: n, cur, next, pct: Math.min(1, Math.max(0, (xp - cur) / (next - cur))), toNext: next - xp };
}
