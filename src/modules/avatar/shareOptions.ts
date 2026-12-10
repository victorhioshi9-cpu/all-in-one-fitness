/**
 * shareOptions.ts - Qué datos aparecen en las tarjetas compartibles (lógica pura, sin imports).
 * El usuario elige qué mostrar y qué mantener privado. Por defecto se muestra todo (como antes).
 */
export interface ShareOptions {
  name: boolean;
  photo: boolean;
  rank: boolean;
  level: boolean;
  attrs: boolean;
  stats: boolean;
  volume: boolean;
}

export const DEFAULT_SHARE: ShareOptions = { name: true, photo: true, rank: true, level: true, attrs: true, stats: true, volume: true };

export const SHARE_LABELS: { key: keyof ShareOptions; label: string }[] = [
  { key: "name", label: "Nombre" },
  { key: "photo", label: "Foto" },
  { key: "rank", label: "Rango" },
  { key: "level", label: "Nivel y XP" },
  { key: "attrs", label: "Atributos" },
  { key: "stats", label: "Entrenos y racha" },
  { key: "volume", label: "Volumen (kg)" }
];

/** Completa con los valores por defecto lo que falte o venga mal (guardados antiguos, datos corruptos). */
export function sanitizeShare(v: unknown): ShareOptions {
  const out = { ...DEFAULT_SHARE };
  if (v && typeof v === "object") {
    for (const k of Object.keys(DEFAULT_SHARE) as (keyof ShareOptions)[]) {
      const x = (v as Record<string, unknown>)[k];
      if (typeof x === "boolean") out[k] = x;
    }
  }
  return out;
}
