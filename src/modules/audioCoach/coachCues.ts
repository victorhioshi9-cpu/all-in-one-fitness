/**
 * coachCues.ts - Frases CORTAS del coach por voz (puro, sin UI ni audio).
 * Regla: en un gimnasio con ruido solo se entienden palabras sueltas y números,
 * así que las frases son breves y no se repiten en bucle.
 */

/** "90 segundos", "2 minutos", "2 minutos y medio". */
export function spokenDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  if (s < 120) return `${s} segundos`;
  const m = Math.floor(s / 60), r = s % 60;
  const mw = `${m} minutos`;
  if (r === 0) return mw;
  if (r === 30) return `${mw} y medio`;
  return `${mw} ${r} segundos`;
}

/** Cue al subir el contador de repeticiones. null = no decir nada. */
export function repCue(count: number, target: number): string | null {
  if (count <= 0) return null;
  if (target > 0 && count >= target) return null;           // la frase de fin de serie la da el descanso
  if (target > 1 && count === target - 1) return `${count}, última`;
  return String(count);
}

export function setCompleteCue(count: number, restSec: number): string {
  return `Serie completa. Descansa ${spokenDuration(restSec)}`;
}

export function restStartCue(restSec: number): string {
  return `Descansa ${spokenDuration(restSec)}`;
}

/** Cue durante el descanso según los segundos que faltan. */
export function restTickCue(left: number, total: number): string | null {
  if (left === 3) return "Tres";
  if (left === 2) return "Dos";
  if (left === 1) return "Uno";
  if (left === 10 && total >= 25) return "Diez segundos";
  if (left === 30 && total >= 60) return "Treinta segundos";
  return null;
}

export const restEndCue = (nextSet: number): string => `Serie ${nextSet}. ¡Vamos!`;
export const readyCue = "Listo";
export const prCue = "¡Récord personal!";

/** Recorta un aviso de técnica a lo esencial (máx. ~8 palabras, sin prefijos). */
export function shortenFault(msg: string): string {
  const clean = msg.replace(/^No contó:\s*/i, "No contó, ").replace(/[⚠️❗]/g, "").trim();
  const words = clean.split(/\s+/);
  return words.length <= 8 ? clean : words.slice(0, 8).join(" ");
}

/** Evita repetir avisos: mismo aviso ≥ 15 s, cualquier aviso ≥ 6 s. */
export class CueThrottler {
  private lastAny = -Infinity;
  private last = new Map<string, number>();
  constructor(private anyMs = 6000, private sameMs = 15000) {}
  allow(key: string, now: number): boolean {
    if (now - this.lastAny < this.anyMs) return false;
    const t = this.last.get(key);
    if (t !== undefined && now - t < this.sameMs) return false;
    this.lastAny = now;
    this.last.set(key, now);
    return true;
  }
  reset() { this.lastAny = -Infinity; this.last.clear(); }
}
