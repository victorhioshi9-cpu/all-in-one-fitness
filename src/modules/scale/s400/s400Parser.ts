/**
 * s400Parser.ts
 * ----------------------------------------------------------------------------
 * Parsea los datos de composición corporal de la báscula Xiaomi S400.
 *
 * La S400 envía dos tipos de frames:
 * - Live: peso en tiempo real (~0.3s) + flag de estabilidad
 * - Final: peso final + impedancia dual + todos los datos de body composition
 *
 * Datos que la S400 calcula internamente (no son estimaciones):
 * - Peso (kg)
 * - % Grasa
 * - % Agua corporal
 * - Masa muscular (kg)
 * - Masa ósea (kg)
 * - Grasa visceral (nivel 1-30)
 * - Proteína (%)
 * - BMR (kcal)
 * - Edad metabólica (años)
 * - Body score (0-100)
 * - Body type (10 categorías)
 * - Masa grasa (kg)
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
  impedanceOhm: number;      // Impedancia a 50kHz
  impedanceOhm250: number;   // Impedancia a 250kHz (dual)
  fatPct: number;            // % grasa
  waterPct: number;          // % agua corporal
  muscleKg: number;          // masa muscular (kg)
  boneKg: number;            // masa ósea (kg)
  visceralFat: number;       // grasa visceral (nivel 1-30)
  proteinPct: number;        // % proteína
  bmrKcal: number;           // metabolismo basal (kcal)
  metabolicAge: number;      // edad metabólica (años)
  bodyScore: number;         // score corporal (0-100)
  bodyType: string;          // tipo de cuerpo
  fatMassKg: number;         // masa grasa (kg)
  leanMassKg: number;        // masa magra (kg)
  bmi: number;               // IMC
  timestamp: number;         // ms epoch
}

export type S400Event = S400LiveWeight | S400BodyComposition;

// Categorías de body type de la S400
const BODY_TYPES = [
  "Delgado",           // 0
  "Bajo peso",         // 1
  "Obesidad oculta",   // 2
  "Delgado musculoso", // 3
  "Delgado",           // 4
  "En forma",          // 5
  "Musculoso",         // 6
  "Sobrepeso",         // 7
  "Atlético",          // 8
  "Obeso"              // 9
];

/**
 * Parsea un frame LIVE (peso en tiempo real).
 * Frame: [weight_bytes...] [flags]
 * El peso viene como uint16 en hectogramos (1 hg = 0.1 kg).
 */
export function parseLiveFrame(data: Uint8Array): S400LiveWeight {
  // El peso suele estar en los primeros 2 bytes como uint16 little-endian
  // en unidades de 0.01 kg o 0.05 kg según el firmware.
  const rawWeight = data[0] | (data[1] << 8);
  const weightKg = rawWeight / 200; // S400 usa 1/200 kg

  // Flag de estabilidad (bit en byte de flags)
  const flags = data.length > 2 ? data[2] : 0;
  const stable = (flags & 0x01) !== 0;

  // Impedancia opcional (si viene en el frame live)
  let impedanceOhm: number | null = null;
  if (data.length >= 5) {
    impedanceOhm = data[3] | (data[4] << 8);
    if (impedanceOhm === 0 || impedanceOhm > 1500) impedanceOhm = null;
  }

  return { type: "live", weightKg, stable, impedanceOhm };
}

/**
 * Parsea un frame FINAL (composición corporal completa).
 *
 * La S400 envía los datos como un CSV ASCII dentro del frame encriptado.
 * Formato típico (firmware 2.1.1_0006):
 *   "weight,impedance50,impedance250,fat,water,muscle,bone,visceral,protein,bmr,metabolicAge,bodyScore,bodyType"
 *
 * Ejemplo:
 *   "75.30,485,492,22.5,55.8,30.2,3.1,9,18.5,1680,25,85,5"
 */
export function parseFinalFrame(csv: string): S400BodyComposition {
  const parts = csv.split(",").map(s => parseFloat(s.trim()));

  const weightKg = parts[0] || 0;
  const impedanceOhm = parts[1] || 0;
  const impedanceOhm250 = parts[2] || 0;
  const fatPct = parts[3] || 0;
  const waterPct = parts[4] || 0;
  const muscleKg = parts[5] || 0;
  const boneKg = parts[6] || 0;
  const visceralFat = parts[7] || 0;
  const proteinPct = parts[8] || 0;
  const bmrKcal = parts[9] || 0;
  const metabolicAge = parts[10] || 0;
  const bodyScore = parts[11] || 0;
  const bodyTypeIdx = Math.round(parts[12] || 0);

  const fatMassKg = weightKg * (fatPct / 100);
  const leanMassKg = weightKg - fatMassKg;
  const heightM = 1.70; // TODO: obtener del perfil
  const bmi = weightKg / (heightM * heightM);

  return {
    type: "final",
    weightKg,
    impedanceOhm,
    impedanceOhm250,
    fatPct,
    waterPct,
    muscleKg,
    boneKg,
    visceralFat,
    proteinPct,
    bmrKcal,
    metabolicAge,
    bodyScore,
    bodyType: BODY_TYPES[bodyTypeIdx] || `Tipo ${bodyTypeIdx}`,
    fatMassKg,
    leanMassKg,
    bmi,
    timestamp: Date.now()
  };
}

/**
 * Decodifica datos de un buffer BLE crudo.
 * Intenta interpretar como frame live o final.
 */
export function decodeFrame(data: Uint8Array): S400Event | null {
  // Si empieza con un número y tiene comas, es CSV (final frame)
  const asString = Buffer.from(data).toString("utf-8");
  if (asString.includes(",") && !asString.includes("\u0000")) {
    try {
      return parseFinalFrame(asString);
    } catch {
      // no es CSV válido
    }
  }

  // Sino, intentar como frame live
  try {
    return parseLiveFrame(data);
  } catch {
    return null;
  }
}

// Polyfill de Buffer si no existe
const Buffer = {
  from(data: Uint8Array): { toString(enc: string): string } {
    let str = "";
    for (let i = 0; i < data.length; i++) {
      str += String.fromCharCode(data[i]);
    }
    return { toString: () => str };
  }
};
