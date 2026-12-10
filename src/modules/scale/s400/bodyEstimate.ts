/**
 * bodyEstimate.ts - Composición corporal ESTIMADA a partir de peso + impedancia.
 * ----------------------------------------------------------------------------
 * IMPORTANTE: la S400 solo transmite por Bluetooth peso, pulso e impedancia. El
 * % de grasa, agua, músculo y hueso que muestra la app de Xiaomi los calcula la
 * propia app con un algoritmo propietario que NO es público. Aquí se usan las
 * fórmulas abiertas y muy difundidas de la comunidad (báscula Mi Body Composition),
 * que usan solo la impedancia de 50 kHz. Son ESTIMACIONES: útiles para ver la
 * tendencia, no para un diagnóstico, y pueden diferir de las de Mi Home.
 * Puro: sin Bluetooth ni React.
 */
export type Sex = "male" | "female";

export interface EstimateInput {
  weightKg: number;
  impedanceOhm: number | null;   // 50 kHz
  heightCm: number | null;
  ageYears: number | null;
  sex: Sex | null;
}

export interface BodyEstimate {
  bmi: number | null;
  bmr: number | null;            // kcal/día (Mifflin-St Jeor)
  fatPct: number | null;
  fatKg: number | null;
  leanKg: number | null;
  waterPct: number | null;
  muscleKg: number | null;
  boneKg: number | null;
  missing: string[];             // qué falta del perfil para estimar
  warning: string | null;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function estimateBody(i: EstimateInput): BodyEstimate {
  const out: BodyEstimate = {
    bmi: null, bmr: null, fatPct: null, fatKg: null, leanKg: null, waterPct: null, muscleKg: null, boneKg: null,
    missing: [], warning: null
  };
  const { weightKg: w, heightCm: h, ageYears: age, sex } = i;
  if (!h) out.missing.push("estatura");
  if (!age) out.missing.push("edad");
  if (!sex) out.missing.push("sexo");
  if (h) out.bmi = r1(w / Math.pow(h / 100, 2));
  if (h && age && sex) out.bmr = Math.round(10 * w + 6.25 * h - 5 * age + (sex === "male" ? 5 : -161));

  if (!i.impedanceOhm) { out.missing.push("impedancia (mide descalzo y con los pies secos)"); return out; }
  if (!h || !age || !sex) return out;
  // Rango físico razonable de la impedancia del cuerpo (Ω): fuera de él la medición no es fiable
  if (i.impedanceOhm < 100 || i.impedanceOhm > 3000) {
    out.warning = "La impedancia está fuera de rango (100–3000 Ω). Pésate descalzo, con los pies secos, y repite.";
    return out;
  }

  // Masa magra "LBM" (fórmula abierta de la Mi Body Composition Scale, impedancia a 50 kHz)
  const lbm = (h * 9.058 / 100) * (h / 100) + w * 0.32 + 12.226 - i.impedanceOhm * 0.0068 - age * 0.0542;
  const k = sex === "female" ? (age <= 49 ? 9.25 : 7.25) : 0.8;
  let coef = 1.0;
  if (sex === "male" && w < 61) coef = 0.98;
  else if (sex === "female" && w > 60) { coef = 0.96; if (h > 160) coef *= 1.03; }
  else if (sex === "female" && w < 50) { coef = 1.02; if (h > 160) coef *= 1.03; }
  const fat = (1 - ((lbm - k) * coef) / w) * 100;
  if (!Number.isFinite(fat) || fat < 3 || fat > 60) {
    out.warning = "La impedancia dio un resultado fuera de lo normal. Pésate descalzo, con los pies secos y sin ropa mojada, y repite.";
    return out;
  }
  const fatPct = clamp(fat, 5, 60);
  let water = (100 - fatPct) * 0.7;
  water = clamp(water * (water <= 50 ? 1.02 : 0.98), 35, 75);
  let bone = ((sex === "female" ? 0.245691014 : 0.18016894) - lbm * 0.05158) * -1;
  bone = clamp(bone > 2.2 ? bone + 0.1 : bone - 0.1, 0.5, 8);
  const fatKg = (fatPct / 100) * w;

  out.fatPct = r1(fatPct); out.fatKg = r1(fatKg); out.leanKg = r1(w - fatKg);
  out.waterPct = r1(water); out.boneKg = r1(bone); out.muscleKg = r1(clamp(w - fatKg - bone, 10, 120));
  return out;
}
