/**
 * days.ts - Helpers de fechas 'YYYY-MM-DD' en zona horaria LOCAL del dispositivo
 * (misma convención que intelligence/dateUtils: nunca UTC).
 */
import { toLocalISO, parseLocalISO } from "@/modules/intelligence/dateUtils";

export const dayKey = (ms: number): string => toLocalISO(new Date(ms));
export const todayKey = (): string => toLocalISO(new Date());

export function addDays(key: string, n: number): string {
  const d = parseLocalISO(key);
  d.setDate(d.getDate() + n);
  return toLocalISO(d);
}

/** Días consecutivos terminando en `endKey` (incluido), de más antiguo a más reciente. */
export function lastNDays(endKey: string, count: number): string[] {
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) out.push(addDays(endKey, -i));
  return out;
}

/** Lunes de la semana de `key`. */
export function weekStart(key: string): string {
  const d = parseLocalISO(key);
  const dow = (d.getDay() + 6) % 7; // lunes = 0
  d.setDate(d.getDate() - dow);
  return toLocalISO(d);
}

export function dayDiff(a: string, b: string): number {
  const ms = parseLocalISO(b).getTime() - parseLocalISO(a).getTime();
  return Math.round(ms / 86400000);
}

const DAY_SHORT = ["D", "L", "M", "X", "J", "V", "S"];
export const dayLetter = (key: string): string => DAY_SHORT[parseLocalISO(key).getDay()];
export function shortDate(key: string): string {
  const d = parseLocalISO(key);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}
