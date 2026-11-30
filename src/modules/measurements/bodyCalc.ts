/**
 * bodyCalc.ts - Cálculos de composición corporal a partir de medidas (cm/kg).
 * Funciones puras, sin dependencias: fáciles de probar.
 *
 * Fórmulas:
 *  - % grasa: método de la Marina de EE. UU. (U.S. Navy), con medidas en cm.
 *      Hombre: 495 / (1.0324 − 0.19077·log10(cintura − cuello) + 0.15456·log10(altura)) − 450
 *      Mujer:  495 / (1.29579 − 0.35004·log10(cintura + cadera − cuello) + 0.22100·log10(altura)) − 450
 *    Es una ESTIMACIÓN (error típico de unos ±3–4 puntos de %); sirve para ver tendencia.
 *  - Índice cintura/altura (WHtR) e índice cintura/cadera (WHR): umbrales de riesgo habituales (OMS / NICE).
 *  - Categorías de % grasa: rangos del ACE (American Council on Exercise).
 */

export type Sex = "male" | "female";
export type GoalKind = "lose" | "maintain" | "gain" | "hypertrophy";

export type MeasureKey =
  | "weight_kg" | "neck_cm" | "shoulders_cm" | "chest_cm" | "waist_cm"
  | "hip_cm" | "arm_cm" | "forearm_cm" | "thigh_cm" | "calf_cm";

export type Measures = Partial<Record<MeasureKey, number | null>>;

const round1 = (n: number) => Math.round(n * 10) / 10;
const round05 = (n: number) => Math.round(n * 2) / 2;
const ok = (n: number | null | undefined): n is number =>
  typeof n === "number" && Number.isFinite(n) && n > 0;

/** IMC (kg/m²). */
export function bmi(weightKg: number | null, heightCm: number | null): number | null {
  if (!ok(weightKg) || !ok(heightCm)) return null;
  const m = heightCm / 100;
  return round1(weightKg / (m * m));
}

export function bmiCategory(v: number): string {
  if (v < 18.5) return "Bajo peso";
  if (v < 25) return "Rango saludable";
  if (v < 30) return "Sobrepeso";
  return "Obesidad";
}

/** % de grasa por método Navy. Devuelve null si faltan medidas o no son coherentes. */
export function navyBodyFat(
  sex: Sex, heightCm: number | null, waistCm: number | null,
  neckCm: number | null, hipCm?: number | null
): number | null {
  if (!ok(heightCm) || !ok(waistCm) || !ok(neckCm)) return null;
  let bf: number;
  if (sex === "male") {
    const d = waistCm - neckCm;
    if (d <= 0) return null;
    bf = 495 / (1.0324 - 0.19077 * Math.log10(d) + 0.15456 * Math.log10(heightCm)) - 450;
  } else {
    if (!ok(hipCm)) return null;
    const d = waistCm + hipCm - neckCm;
    if (d <= 0) return null;
    bf = 495 / (1.29579 - 0.35004 * Math.log10(d) + 0.221 * Math.log10(heightCm)) - 450;
  }
  if (!Number.isFinite(bf)) return null;
  return round1(Math.min(60, Math.max(3, bf)));
}

/** Categoría de % grasa (ACE). */
export function bodyFatCategory(sex: Sex, bf: number): string {
  const r = sex === "male" ? [6, 14, 18, 25] : [14, 21, 25, 32];
  if (bf < r[0]) return "Grasa esencial (muy bajo)";
  if (bf < r[1]) return "Atlético";
  if (bf < r[2]) return "Fitness";
  if (bf < r[3]) return "Promedio";
  return "Alto";
}

export function waistToHeight(waistCm: number | null, heightCm: number | null) {
  if (!ok(waistCm) || !ok(heightCm)) return null;
  const v = Math.round((waistCm / heightCm) * 100) / 100;
  const label = v < 0.4 ? "Bajo" : v < 0.5 ? "Saludable" : v < 0.6 ? "Elevado" : "Alto";
  return { value: v, label };
}

export function waistToHip(sex: Sex, waistCm: number | null, hipCm: number | null) {
  if (!ok(waistCm) || !ok(hipCm)) return null;
  const v = Math.round((waistCm / hipCm) * 100) / 100;
  const limit = sex === "male" ? 0.9 : 0.85;
  return { value: v, label: v >= limit ? "Riesgo elevado" : "Saludable" };
}

/** Rango de peso con IMC 18.5–24.9 para la altura. */
export function bmiWeightRange(heightCm: number | null) {
  if (!ok(heightCm)) return null;
  const m = heightCm / 100;
  return { min: round1(18.5 * m * m), max: round1(24.9 * m * m) };
}

export interface BodySummary {
  bmi: number | null;
  bmiLabel: string | null;
  bodyFatPct: number | null;
  bodyFatLabel: string | null;
  leanMassKg: number | null;
  fatMassKg: number | null;
  whtr: { value: number; label: string } | null;
  whr: { value: number; label: string } | null;
}

export function summarize(
  sex: Sex | null, heightCm: number | null, m: Measures,
  manualBodyFatPct?: number | null
): BodySummary {
  const weight = m.weight_kg ?? null;
  const b = bmi(weight, heightCm);
  const navy = sex ? navyBodyFat(sex, heightCm, m.waist_cm ?? null, m.neck_cm ?? null, m.hip_cm ?? null) : null;
  const bf = navy ?? (ok(manualBodyFatPct) ? manualBodyFatPct : null);
  const lean = ok(weight) && bf !== null ? round1(weight * (1 - bf / 100)) : null;
  return {
    bmi: b,
    bmiLabel: b !== null ? bmiCategory(b) : null,
    bodyFatPct: bf,
    bodyFatLabel: sex && bf !== null ? bodyFatCategory(sex, bf) : null,
    leanMassKg: lean,
    fatMassKg: ok(weight) && lean !== null ? round1(weight - lean) : null,
    whtr: waistToHeight(m.waist_cm ?? null, heightCm),
    whr: sex ? waistToHip(sex, m.waist_cm ?? null, m.hip_cm ?? null) : null
  };
}

export interface WeightRecommendation {
  /** Peso objetivo sugerido (múltiplo de 0.5 kg). */
  targetWeightKg: number;
  deltaKg: number;                 // negativo = bajar
  targetBodyFatPct: number | null;
  bmiRange: { min: number; max: number } | null;
  weeks: number | null;            // estimación de semanas hasta el objetivo
  notes: string[];
}

/**
 * Recomienda un peso objetivo usando tu composición (si hay % de grasa) y no solo el IMC.
 * - Con % de grasa: conserva tu masa magra y calcula el peso al que llegarías con un % de
 *   grasa objetivo (hombre 15 % / mujer 24 % para "perder grasa").
 * - Sin % de grasa: usa el rango de IMC saludable.
 * Es orientativo; no sustituye a un profesional de la salud.
 */
export function recommendWeight(args: {
  sex: Sex; heightCm: number; weightKg: number; bodyFatPct: number | null; goal: GoalKind;
}): WeightRecommendation {
  const { sex, heightCm, weightKg, bodyFatPct, goal } = args;
  const range = bmiWeightRange(heightCm);
  const notes: string[] = [];
  let target = weightKg;
  let targetBf: number | null = bodyFatPct;

  const loseBf = sex === "male" ? 15 : 24;
  const highBf = sex === "male" ? 25 : 32;

  if (goal === "lose") {
    if (bodyFatPct !== null) {
      if (bodyFatPct <= loseBf) {
        notes.push(`Con ~${bodyFatPct}% de grasa ya estás en rango fitness/atlético: no te recomendamos bajar más de peso. Si quieres definir, hazlo con recomposición (entrenar fuerza y comer proteína).`);
      } else {
        const lean = weightKg * (1 - bodyFatPct / 100);
        target = lean / (1 - loseBf / 100);
        targetBf = loseBf;
        notes.push(`Conservando tu masa magra (~${round1(lean)} kg), llegarías a ~${loseBf}% de grasa con este peso.`);
      }
    } else if (range && weightKg > range.max) {
      target = range.max;
      notes.push("Sin % de grasa usamos el IMC saludable como referencia. Si tienes mucho músculo, el IMC puede engañar: mide cintura y cuello para afinar.");
    } else {
      notes.push("Tu peso ya está dentro del rango saludable por IMC. Mide cintura y cuello para ver tu % de grasa antes de bajar más.");
    }
  } else if (goal === "gain" || goal === "hypertrophy") {
    if (bodyFatPct !== null && bodyFatPct >= highBf) {
      notes.push(`Con ~${bodyFatPct}% de grasa conviene primero recomposición (mantener peso, entrenar fuerza) y subir más adelante.`);
    } else {
      target = weightKg + 3;
      notes.push("Meta de volumen limpio: unos +3 kg subiendo ~0.25 kg por semana para ganar sobre todo músculo.");
      if (range && target > range.max && bodyFatPct === null) {
        notes.push("Ese peso supera el rango de IMC; mide cintura y cuello para comprobar que ganas músculo y no grasa.");
      }
    }
  } else {
    notes.push("Objetivo de mantenimiento: tu peso actual es la referencia. Vigila cintura y % de grasa más que la báscula.");
  }

  target = round05(target);
  const delta = round1(target - weightKg);
  let weeks: number | null = null;
  if (delta < 0) weeks = Math.max(1, Math.round(Math.abs(delta) / (weightKg * 0.0075)));
  else if (delta > 0) weeks = Math.max(1, Math.round(delta / 0.25));

  return { targetWeightKg: target, deltaKg: delta, targetBodyFatPct: targetBf, bmiRange: range, weeks, notes };
}

/** Cambios entre dos mediciones (positivo = aumentó). */
export function diffMeasures(prev: Measures, curr: Measures): Partial<Record<MeasureKey, number>> {
  const out: Partial<Record<MeasureKey, number>> = {};
  (Object.keys(curr) as MeasureKey[]).forEach((k) => {
    const a = prev[k]; const b = curr[k];
    if (ok(a) && ok(b)) out[k] = round1(b - a);
  });
  return out;
}
