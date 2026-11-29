/**
 * summary.ts - Resumen en lenguaje natural de un periodo (semana o mes) frente
 * al anterior. Puro y sin dependencias de UI.
 */
import { pctDelta, type PeriodStats } from "./aggregate";
import { MUSCLE_LABEL, type MuscleId } from "@/modules/muscles/muscles";
import type { IconName } from "@/components/Icon";

export interface SummaryLine { icon: IconName; text: string; tone: "good" | "bad" | "neutral" }

const KEY_MUSCLES: MuscleId[] = ["chest", "lats", "shoulders", "quads", "hamstrings", "glutes", "biceps", "triceps", "abs"];
const fmt = (n: number) => Math.round(n).toLocaleString("es-PE");
const sign = (n: number) => (n > 0 ? "+" : "");

export function buildSummary(
  cur: PeriodStats, prev: PeriodStats, muscles: Partial<Record<MuscleId, number>>,
  streak: { current: number; best: number }, label: "semana" | "mes"
): SummaryLine[] {
  const out: SummaryLine[] = [];
  const word = label === "semana" ? "esta semana" : "este mes";
  const stepGoalDays = (cur.avgSteps ?? 0) > 0;

  // Entrenos
  if (cur.sessions === 0) {
    out.push({ icon: "barbell-outline", text: `No registraste entrenos ${word}. ¡Una sesión corta ya cuenta!`, tone: "bad" });
  } else {
    const d = cur.sessions - prev.sessions;
    const cmp = prev.sessions === 0 ? "" : d === 0 ? " (igual que antes)" : ` (${sign(d)}${d} vs periodo anterior)`;
    out.push({ icon: "barbell-outline", text: `Entrenaste ${cur.sessions} ${cur.sessions === 1 ? "día" : "días"} ${word}${cmp}.`, tone: d >= 0 ? "good" : "neutral" });
  }

  // Volumen
  if (cur.volume > 0) {
    const p = pctDelta(cur.volume, prev.volume);
    const cmp = p === null ? "" : ` (${sign(p)}${Math.round(p)} %)`;
    out.push({ icon: "cube-outline", text: `Volumen total: ${fmt(cur.volume)} kg en ${cur.sets} series${cmp}.`, tone: p !== null && p < -15 ? "bad" : "good" });
  }

  // Músculos
  const trained = (Object.keys(muscles) as MuscleId[]).filter((m) => (muscles[m] ?? 0) > 0).sort((a, b) => muscles[b]! - muscles[a]!);
  if (trained.length > 0) out.push({ icon: "body-outline", text: `Lo más trabajado: ${MUSCLE_LABEL[trained[0]]} (${fmt(muscles[trained[0]]!)} kg).`, tone: "neutral" });
  if (cur.sessions >= 2) {
    const skipped = KEY_MUSCLES.filter((m) => !(muscles[m] && muscles[m]! > 0));
    if (skipped.length > 0 && skipped.length < KEY_MUSCLES.length) {
      out.push({ icon: "alert-circle-outline", text: `Sin trabajar ${word}: ${skipped.slice(0, 4).map((m) => MUSCLE_LABEL[m]).join(", ")}.`, tone: "bad" });
    }
  }

  // Pasos
  if (stepGoalDays && cur.avgSteps !== null) {
    const p = pctDelta(cur.avgSteps, prev.avgSteps);
    out.push({ icon: "walk-outline", text: `Promedio de ${fmt(cur.avgSteps)} pasos al día${p === null ? "" : ` (${sign(p)}${Math.round(p)} %)`}.`, tone: cur.avgSteps >= 8000 ? "good" : "neutral" });
  }

  // Sueño
  if (cur.avgSleepH !== null) {
    out.push({ icon: "moon-outline", text: `Dormiste ${cur.avgSleepH.toFixed(1)} h de promedio${cur.avgSleepH < 7 ? ": intenta llegar a 7 h o más" : ""}.`, tone: cur.avgSleepH >= 7 ? "good" : "bad" });
  }

  // Peso
  if (cur.weightStart !== null && cur.weightEnd !== null && cur.weightStart !== cur.weightEnd) {
    const d = cur.weightEnd - cur.weightStart;
    out.push({ icon: "scale-outline", text: `Peso: ${cur.weightStart.toFixed(1)} → ${cur.weightEnd.toFixed(1)} kg (${sign(d)}${d.toFixed(1)}).`, tone: "neutral" });
  }

  // Racha
  if (streak.current >= 2) out.push({ icon: "flame", text: streak.best > streak.current ? `Racha actual: ${streak.current} días (tu mejor: ${streak.best}).` : `Racha actual: ${streak.current} días, ¡tu mejor racha!`, tone: "good" });
  return out;
}
