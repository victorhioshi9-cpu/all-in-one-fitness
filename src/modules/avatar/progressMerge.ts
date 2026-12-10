/**
 * progressMerge.ts - Respaldo y restauración del progreso del perfil (lógica pura, sin imports).
 *
 * Principios (el progreso solo AVANZA):
 *  - Al respaldar se quita la foto (es una ruta local que no existirá tras reinstalar).
 *  - Al restaurar se FUSIONA con lo que haya en el teléfono, nunca se pisa hacia atrás:
 *    máximos de XP/rango, unión de retos cobrados, marcos y títulos.
 */

const num = (v: unknown, d = 0): number => (typeof v === "number" && isFinite(v) ? v : d);
const arr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);
const rec = (v: unknown): Record<string, number> => {
  const out: Record<string, number> = {};
  if (v && typeof v === "object") for (const [k, x] of Object.entries(v as object)) if (typeof x === "number") out[k] = x;
  return out;
};
const union = (a: string[], b: string[]): string[] => Array.from(new Set([...a, ...b]));

function parse(raw: string | null | undefined): Record<string, any> | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw);
    return p && typeof p === "object" && !Array.isArray(p) ? p : null;
  } catch { return null; }
}

/** Une los resúmenes de temporada de ambos lados; si coinciden, gana el que tenga más días entrenados. */
function mergeSeasonLogs(a: unknown, b: unknown): Record<string, any> {
  const out: Record<string, any> = {};
  for (const src of [b, a]) {
    if (!src || typeof src !== "object") continue;
    for (const [k, v] of Object.entries(src as Record<string, any>)) {
      if (!v || typeof v !== "object") continue;
      if (!out[k] || num(v.daysTrained) >= num(out[k].daysTrained)) out[k] = v;
    }
  }
  return out;
}

/** Copia para la nube: igual, pero sin la ruta local de la foto. Si no es JSON válido, se devuelve tal cual. */
export function sanitizeAvatarForBackup(raw: string): string {
  const p = parse(raw);
  if (!p) return raw;
  return JSON.stringify({ ...p, photoUri: null });
}

/**
 * Fusiona el progreso local con el respaldo remoto. Devuelve el JSON a guardar.
 * Las preferencias visuales (foto, marco y título elegidos) mandan las locales si existen.
 */
export function mergeAvatarProgress(localRaw: string | null, remoteRaw: string): string {
  const r = parse(remoteRaw);
  const l = parse(localRaw);
  if (!r) return localRaw ?? remoteRaw;
  if (!l) return JSON.stringify({ ...r, photoUri: null });

  const claimed: Record<string, number> = { ...rec(r.claimed) };
  for (const [k, v] of Object.entries(rec(l.claimed))) claimed[k] = Math.max(claimed[k] ?? 0, v);
  const claimedSum = Object.values(claimed).reduce((a, b) => a + b, 0);

  const xpPeak = Math.max(num(l.xpPeak), num(r.xpPeak), num(l.xp), num(r.xp));
  return JSON.stringify({
    ...r,
    ...l, // visual y cualquier campo desconocido: lo local manda
    photoUri: l.photoUri ?? null,
    selectedFrame: l.selectedFrame ?? r.selectedFrame ?? "auto",
    selectedTitle: l.selectedTitle ?? r.selectedTitle ?? "auto",
    tenureDays: Math.max(num(l.tenureDays), num(r.tenureDays)),
    eventFrames: union(arr(l.eventFrames), arr(r.eventFrames)),
    titleIds: union(arr(l.titleIds), arr(r.titleIds)),
    celebratedDays: Math.max(num(l.celebratedDays), num(r.celebratedDays)),
    celebratedLevel: Math.max(num(l.celebratedLevel), num(r.celebratedLevel)),
    celebratedRank: Math.max(num(l.celebratedRank, -1), num(r.celebratedRank, -1)),
    rankPeak: Math.max(num(l.rankPeak), num(r.rankPeak)),
    seasonCursor: Math.max(num(l.seasonCursor, -1), num(r.seasonCursor, -1)),
    seasonLog: mergeSeasonLogs(l.seasonLog, r.seasonLog),
    attrPoints: {
      fuerza: Math.max(num(l.attrPoints?.fuerza), num(r.attrPoints?.fuerza)),
      resistencia: Math.max(num(l.attrPoints?.resistencia), num(r.attrPoints?.resistencia)),
      disciplina: Math.max(num(l.attrPoints?.disciplina), num(r.attrPoints?.disciplina))
    },
    xpPeak,
    xp: xpPeak,
    bonusXp: Math.max(num(l.bonusXp), num(r.bonusXp), claimedSum),
    claimed
  });
}
