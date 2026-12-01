/**
 * s400Parser.ts
 * ----------------------------------------------------------------------------
 * Parsea los datos de composición corporal de la Xiaomi Scale S400.
 */

export interface S400LiveWeight {
  type: "live";
  weightKg: number;
  stable: boolean;
  impedanceOhm: number | null;
}

export interface S400BodyComposition {
  type: "final";
  weightKg: number;
  impedanceOhm: number;
  impedanceOhm250: number;
  fatPct: number;
  waterPct: number;
  muscleKg: number;
  boneKg: number;
  visceralFat: number;
  proteinPct: number;
  bmrKcal: number;
  metabolicAge: number;
  bodyScore: number;
  bodyType: string;
  fatMassKg: number;
  leanMassKg: number;
  bmi: number;
  timestamp: number;
}

export type S400Event = S400LiveWeight | S400BodyComposition;

const BODY_TYPES = [
  "Delgado", "Bajo peso", "Obesidad oculta", "Delgado musculoso",
  "Delgado", "En forma", "Musculoso", "Sobrepeso", "Atlético", "Obeso"
];

export function parseLiveFrame(data: Uint8Array): S400LiveWeight {
  const rawWeight = data[0] | (data[1] << 8);
  const weightKg = rawWeight / 200;
  const flags = data.length > 2 ? data[2] : 0;
  const stable = (flags & 0x01) !== 0;
  let impedanceOhm: number | null = null;
  if (data.length >= 5) {
    impedanceOhm = data[3] | (data[4] << 8);
    if (impedanceOhm === 0 || impedanceOhm > 1500) impedanceOhm = null;
  }
  return { type: "live", weightKg, stable, impedanceOhm };
}

export function parseFinalFrame(csv: string): S400BodyComposition {
  const parts = csv.split(",").map(s => parseFloat(s.trim()));
  const weightKg = parts[0] || 0;
  const fatPct = parts[3] || 0;
  const fatMassKg = weightKg * (fatPct / 100);
  const leanMassKg = weightKg - fatMassKg;
  const bmi = weightKg / (1.70 * 1.70);
  return {
    type: "final",
    weightKg,
    impedanceOhm: parts[1] || 0,
    impedanceOhm250: parts[2] || 0,
    fatPct,
    waterPct: parts[4] || 0,
    muscleKg: parts[5] || 0,
    boneKg: parts[6] || 0,
    visceralFat: parts[7] || 0,
    proteinPct: parts[8] || 0,
    bmrKcal: parts[9] || 0,
    metabolicAge: parts[10] || 0,
    bodyScore: parts[11] || 0,
    bodyType: BODY_TYPES[Math.round(parts[12] || 0)] || `Tipo ${parts[12]}`,
    fatMassKg, leanMassKg, bmi,
    timestamp: Date.now()
  };
}
