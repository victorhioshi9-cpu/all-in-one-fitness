/**
 * adaptiveCoach.ts
 * ----------------------------------------------------------------------------
 * Coach adaptativo de calorías. Cruza tu TENDENCIA DE PESO real (báscula) con lo que
 * comiste y decide si tus calorías objetivo deben subir o bajar.
 *
 * Dos métodos:
 *  - "tdee": con ≥10 días de comidas registradas y ≥4 pesajes en ≥10 días, estima tu gasto
 *    real = ingesta media − (cambio de peso × 7700 kcal/kg ÷ 7) y fija el objetivo para
 *    avanzar al ritmo ideal de tu meta. Es el enfoque más preciso.
 *  - "trend": si registras poco, usa solo la velocidad de cambio de peso y corrige con pasos
 *    conservadores (máx. ±250 kcal por revisión).
 * Seguridad: nunca por debajo de tu metabolismo basal / 1200–1500 kcal en déficit, nunca déficit con
 * IMC < 18.5, y el ajuste total queda entre −700 y +700 kcal. Módulo puro (sin acceso a datos).
 */
import type { Goal, Gender } from "@/store/settingsStore";

const KCAL_PER_KG = 7700;

export interface WeightPoint { t: number; kg: number }
export interface IntakeDay { day: string; kcal: number }

export interface TrendResult {
  slopeKgPerWeek: number;
  latestKg: number;
  n: number;
  spanDays: number;
}

/** Regresión lineal del peso en los últimos `days` días (suaviza el ruido de agua/sodio). */
export function weightTrend(points: WeightPoint[], days = 21, now = Date.now()): TrendResult | null {
  const from = now - days * 86_400_000;
  const pts = points.filter((p) => p.t >= from && p.kg > 20 && p.kg < 400).sort((a, b) => a.t - b.t);
  if (pts.length < 4) return null;
  const t0 = pts[0].t;
  const spanDays = (pts[pts.length - 1].t - t0) / 86_400_000;
  if (spanDays < 7) return null;
  const xs = pts.map((p) => (p.t - t0) / 86_400_000);
  const ys = pts.map((p) => p.kg);
  const n = pts.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  if (den === 0) return null;
  const slopePerDay = num / den;
  const intercept = my - slopePerDay * mx;
  return {
    slopeKgPerWeek: slopePerDay * 7,
    latestKg: intercept + slopePerDay * xs[n - 1],
    n, spanDays
  };
}

/** Ritmo ideal de cambio de peso (% del peso corporal por semana) según objetivo. */
export const EXPECTED_PCT: Record<Goal, { min: number; max: number }> = {
  lose: { min: -1.0, max: -0.4 },
  maintain: { min: -0.15, max: 0.15 },
  gain: { min: 0.25, max: 0.6 },
  hypertrophy: { min: 0.1, max: 0.35 }
};

export interface AdjustInput {
  goal: Goal;
  gender: Gender;
  weightKg: number;
  bmi: number;
  bmr: number;
  /** Objetivo calórico del plan SIN ajuste del coach. */
  baseTarget: number;
  /** Ajuste actualmente aplicado. */
  currentAdjust: number;
  trend: TrendResult | null;
  /** Ingestas de los últimos ~14 días. Días con menos de 800 kcal se consideran "sin registrar". */
  intake: IntakeDay[];
}

export type AdjustStatus = "insufficient_data" | "on_track" | "adjust" | "blocked";

export interface AdjustResult {
  status: AdjustStatus;
  method: "tdee" | "trend" | "none";
  title: string;
  message: string;
  reasons: string[];
  newAdjust: number;
  /** Cambio respecto al ajuste actual. */
  step: number;
  estimatedTdee?: number;
  avgIntake?: number;
  loggedDays: number;
  expectedKgPerWeek: { min: number; max: number };
  actualKgPerWeek?: number;
}

const round50 = (n: number) => Math.round(n / 50) * 50;
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const fmt = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(2)}`;

export function recommendAdjustment(i: AdjustInput): AdjustResult {
  const pct = EXPECTED_PCT[i.goal];
  const exp = { min: +(pct.min * i.weightKg / 100).toFixed(2), max: +(pct.max * i.weightKg / 100).toFixed(2) };
  const midKg = (exp.min + exp.max) / 2;
  const logged = i.intake.filter((d) => d.kcal >= 800);
  const loggedDays = logged.length;
  const base: Omit<AdjustResult, "status" | "method" | "title" | "message" | "reasons" | "newAdjust" | "step"> = {
    loggedDays, expectedKgPerWeek: exp, actualKgPerWeek: i.trend ? +i.trend.slopeKgPerWeek.toFixed(2) : undefined
  };
  const keep = (extra: Partial<AdjustResult>): AdjustResult => ({
    ...base, status: "on_track", method: "none", title: "", message: "", reasons: [], newAdjust: i.currentAdjust, step: 0, ...extra
  });

  if (i.goal === "lose" && i.bmi < 18.5) {
    return keep({
      status: "blocked", title: "Sin ajustes de déficit",
      message: "Tu IMC indica bajo peso, así que no ajusto hacia un déficit. Consulta con un profesional si quieres bajar grasa."
    });
  }
  if (!i.trend) {
    return keep({
      status: "insufficient_data", title: "Faltan datos de peso",
      message: "Necesito al menos 4 pesajes repartidos en 7 días o más (últimas 3 semanas) para ver tu tendencia real.",
      reasons: ["Pésate con la báscula 3–4 veces por semana, a la misma hora."]
    });
  }

  const slope = i.trend.slopeKgPerWeek;
  const reasons: string[] = [
    `Tu tendencia de peso: ${fmt(slope)} kg/semana (esperado para tu objetivo: ${fmt(exp.min)} a ${fmt(exp.max)}).`
  ];
  const inRange = slope >= exp.min - 0.05 && slope <= exp.max + 0.05;

  // ---------- Método TDEE (comidas registradas suficientes) ----------
  let method: "tdee" | "trend" = "trend";
  let newAdjust = i.currentAdjust;
  let estimatedTdee: number | undefined;
  let avgIntake: number | undefined;

  if (loggedDays >= 10 && i.trend.n >= 4 && i.trend.spanDays >= 10) {
    method = "tdee";
    avgIntake = logged.reduce((a, d) => a + d.kcal, 0) / loggedDays;
    estimatedTdee = avgIntake - (slope * KCAL_PER_KG) / 7;
    const desiredDelta = (midKg * KCAL_PER_KG) / 7;
    const recommended = estimatedTdee + desiredDelta;
    newAdjust = round50(recommended - i.baseTarget);
    reasons.push(`Comiste en promedio ${Math.round(avgIntake)} kcal (${loggedDays} días registrados) → tu gasto real ronda ${Math.round(estimatedTdee)} kcal.`);
  } else if (!inRange) {
    const error = slope - midKg;                       // kg/semana de más o de menos
    const raw = -(error * KCAL_PER_KG) / 7;            // kcal/día para corregirlo
    newAdjust = i.currentAdjust + clamp(round50(raw * 0.6), -250, 250);   // conservador
    reasons.push(`Registraste ${loggedDays} de los últimos 14 días: con más registros (10+) el cálculo es más preciso.`);
  } else if (loggedDays < 10) {
    reasons.push(`Registraste ${loggedDays} de los últimos 14 días: con 10+ afino mucho más.`);
  }

  // Cambios graduales y límites de seguridad
  newAdjust = clamp(newAdjust, i.currentAdjust - 300, i.currentAdjust + 300);
  newAdjust = clamp(newAdjust, -700, 700);
  const floor = i.goal === "lose" ? Math.max(i.bmr, i.gender === "male" ? 1500 : 1200) : 1200;
  if (i.baseTarget + newAdjust < floor) {
    newAdjust = Math.ceil(floor - i.baseTarget);
    reasons.push(`Limitado para no bajar de ${Math.round(floor)} kcal (mínimo seguro para ti).`);
  }
  const step = newAdjust - i.currentAdjust;

  // En rango y sin diferencia relevante → no tocar nada
  if (inRange && Math.abs(step) < 150) {
    return keep({
      status: "on_track", method, title: "Vas por buen camino ✅",
      message: "Tu peso avanza al ritmo adecuado para tu objetivo. Mantén tus calorías.",
      reasons, estimatedTdee, avgIntake
    });
  }
  if (Math.abs(step) < 100) {
    return keep({
      status: "on_track", method, title: "Sin cambios por ahora",
      message: "La diferencia es pequeña: sigue una semana más antes de tocar nada.",
      reasons, estimatedTdee, avgIntake
    });
  }

  const dir = step > 0 ? "subir" : "bajar";
  const why =
    i.goal === "lose" ? (step < 0 ? "Estás bajando más lento de lo ideal." : "Estás bajando demasiado rápido (riesgo de perder músculo).")
    : i.goal === "maintain" ? (step < 0 ? "Estás subiendo de peso." : "Estás perdiendo peso.")
    : (step > 0 ? "Estás subiendo más lento de lo ideal." : "Estás subiendo demasiado rápido (más grasa de la necesaria).");
  return {
    ...base, status: "adjust", method,
    title: `Conviene ${dir} ${Math.abs(step)} kcal/día`,
    message: `${why} Nuevo objetivo: ${Math.round(i.baseTarget + newAdjust)} kcal/día.`,
    reasons, newAdjust, step, estimatedTdee, avgIntake
  };
}
