/**
 * patterns.ts - Patrones de movimiento (poses inicial/final) y mapa ejercicio→patrón.
 * Cada patrón sirve a varios ejercicios (p. ej. "curl" → curl con barra, mancuerna,
 * martillo, polea). Los ejercicios sin patrón (burpee, battle rope…) no se animan.
 * Ilustración orientativa: vista lateral salvo los marcados "front".
 */
import type { Pattern, Pose } from "./skeleton";

const G = 322, FY = G - 10;  // suelo (el lienzo tiene 40 px extra arriba para press/dominadas) // y del tobillo de pie
const po = (torso: number, thigh: number, shank: number, ua: number, fa: number, x: Partial<Pose> = {}): Pose =>
  ({ torso, thigh, shank, ua, fa, ...x });

export const PATTERNS: Record<string, Pattern> = {
  squat: {
    id: "squat", mode: "stand", anchor: { x: 150, y: FY }, hand: "plate", toB: "Baja", toA: "Sube",
    a: po(180, 0, 0, -20, 171), b: po(140, 85, -25, -20, 171)
  },
  hinge: {
    id: "hinge", mode: "stand", anchor: { x: 130, y: FY }, hand: "plate", toB: "Baja la cadera atrás", toA: "Sube",
    a: po(180, 0, 0, 0, 0), b: po(108, 30, -6, -30, -20)
  },
  lunge: {
    id: "lunge", mode: "split", anchor: { x: 190, y: FY }, hand: "dumbbell", toB: "Baja", toA: "Sube",
    rearPlant: { dx: 105, bend: -1 },
    a: po(180, 0, 0, 0, 0, { hipDx: -45, hipH: 100 }), b: po(180, 0, 0, 0, 0, { hipDx: -50, hipH: 64 })
  },
  bulgarian: {
    id: "bulgarian", mode: "split", anchor: { x: 210, y: FY }, hand: "dumbbell", toB: "Baja", toA: "Sube",
    rearPlant: { dx: 95, lift: 48, bend: -1 },
    scenery: [{ a: { x: 100, y: G - 44 }, b: { x: 135, y: G - 44 }, w: 12 }, { a: { x: 106, y: G - 38 }, b: { x: 106, y: G }, w: 6 }, { a: { x: 130, y: G - 38 }, b: { x: 130, y: G }, w: 6 }],
    a: po(180, 0, 0, 0, 0, { hipDx: -40, hipH: 100 }), b: po(180, 0, 0, 0, 0, { hipDx: -44, hipH: 66 })
  },
  ohp: {
    id: "ohp", mode: "stand", anchor: { x: 150, y: FY }, hand: "plate", toB: "Empuja arriba", toA: "Baja",
    a: po(180, 0, 0, 20, 180), b: po(180, 0, 0, 176, 178)
  },
  curl: {
    id: "curl", mode: "stand", anchor: { x: 150, y: FY }, hand: "dumbbell", toB: "Sube", toA: "Baja",
    a: po(180, 0, 0, 4, 0), b: po(180, 0, 0, 4, 150)
  },
  bentRow: {
    id: "bentRow", mode: "stand", anchor: { x: 120, y: FY }, hand: "plate", toB: "Tira hacia la cadera", toA: "Baja",
    a: po(125, 25, -8, 0, 0), b: po(125, 25, -8, -62, 30)
  },
  uprightRow: {
    id: "uprightRow", mode: "stand", anchor: { x: 150, y: FY }, hand: "plate", toB: "Sube los codos", toA: "Baja",
    a: po(180, 0, 0, 0, 0), b: po(180, 0, 0, 150, -20)
  },
  facePull: {
    id: "facePull", mode: "stand", anchor: { x: 130, y: FY }, hand: "none", toB: "Tira hacia la cara", toA: "Vuelve",
    cableTo: { x: 300, y: 110 },
    a: po(180, 0, 0, 92, 92), b: po(180, 0, 0, -75, 120)
  },
  pushdown: {
    id: "pushdown", mode: "stand", anchor: { x: 150, y: FY }, hand: "none", toB: "Empuja hacia abajo", toA: "Sube",
    cableTo: { x: 175, y: 46 },
    a: po(180, 0, 0, 4, 100), b: po(180, 0, 0, 4, 3)
  },
  calfRaise: {
    id: "calfRaise", mode: "stand", anchor: { x: 150, y: FY }, hand: "none", toB: "Sube de puntillas", toA: "Baja",
    a: po(180, 0, 0, 0, 0, { lift: 0 }), b: po(180, 0, 0, 0, 0, { lift: 9 })
  },
  swing: {
    id: "swing", mode: "stand", anchor: { x: 120, y: FY }, hand: "dumbbell", toB: "Empuja la cadera", toA: "Deja caer",
    a: po(105, 35, -8, -15, -10), b: po(180, 0, 0, 90, 90)
  },
  lateralRaise: {
    id: "lateralRaise", mode: "front", anchor: { x: 160, y: FY }, hand: "dumbbell", toB: "Sube los brazos", toA: "Baja",
    a: po(180, 4, 4, 6, 6), b: po(180, 4, 4, 84, 80)
  },
  jumpingJack: {
    id: "jumpingJack", mode: "front", anchor: { x: 160, y: FY }, hand: "none", toB: "Abre", toA: "Cierra",
    a: po(180, 4, 4, 6, 6, { lift: 0 }), b: po(180, 20, 22, 158, 165, { lift: 14 })
  },
  pushup: {
    id: "pushup", mode: "floor", anchor: { x: 60, y: FY }, hand: "none", toB: "Baja", toA: "Empuja",
    handsPlant: { bend: 1 },
    a: po(112, -68, -68, 0, 0), b: po(92, -88, -88, 0, 0)
  },
  plank: {
    id: "plank", mode: "floor", anchor: { x: 60, y: FY }, hand: "none", toB: "Mantén", toA: "Mantén", isometric: true,
    a: po(100, -80, -80, 0, 90), b: po(100, -80, -80, 0, 90)
  },
  pullup: {
    id: "pullup", mode: "hang", anchor: { x: 160, y: 62 }, hand: "none", ground: false, toB: "Sube", toA: "Baja",
    scenery: [{ a: { x: 100, y: 62 }, b: { x: 230, y: 62 }, w: 5 }],
    a: po(180, 10, -75, 180, 180), b: po(178, 10, -75, 20, 190)
  },
  dips: {
    id: "dips", mode: "hang", anchor: { x: 160, y: 176 }, hand: "none", ground: false, toB: "Baja", toA: "Sube",
    scenery: [{ a: { x: 130, y: 176 }, b: { x: 200, y: 176 }, w: 5 }],
    a: po(180, 10, -80, 0, 0), b: po(170, 10, -80, -100, 70)
  },
  hangingLegRaise: {
    id: "hangingLegRaise", mode: "hang", anchor: { x: 160, y: 54 }, hand: "none", ground: false, toB: "Sube las piernas", toA: "Baja",
    scenery: [{ a: { x: 100, y: 54 }, b: { x: 230, y: 54 }, w: 5 }],
    a: po(180, 6, -35, 180, 180), b: po(180, 85, 80, 180, 180)
  },
  benchPress: {
    id: "benchPress", mode: "hipFixed", anchor: { x: 200, y: 264 }, hand: "plate", ground: true, toB: "Baja al pecho", toA: "Empuja",
    scenery: [{ a: { x: 95, y: 281 }, b: { x: 235, y: 281 }, w: 12 }, { a: { x: 110, y: 287 }, b: { x: 110, y: G }, w: 6 }, { a: { x: 225, y: 287 }, b: { x: 225, y: G }, w: 6 }],
    a: po(-90, 101, 0, 180, 180), b: po(-90, 101, 0, 58, 180)
  },
  inclinePress: {
    id: "inclinePress", mode: "hipFixed", anchor: { x: 205, y: 262 }, hand: "plate", ground: true, toB: "Baja al pecho", toA: "Empuja",
    scenery: [{ a: { x: 205, y: 278 }, b: { x: 150, y: 208 }, w: 12 }, { a: { x: 205, y: 278 }, b: { x: 205, y: G }, w: 6 }, { a: { x: 150, y: 215 }, b: { x: 150, y: G }, w: 6 }],
    a: po(-135, 100, 0, 180, 180), b: po(-135, 100, 0, 75, 195)
  },
  chestMachine: {
    id: "chestMachine", mode: "hipFixed", anchor: { x: 140, y: 252 }, hand: "none", ground: true, toB: "Empuja", toA: "Vuelve",
    scenery: [{ a: { x: 112, y: 262 }, b: { x: 190, y: 262 }, w: 10 }, { a: { x: 118, y: 260 }, b: { x: 128, y: 160 }, w: 8 }],
    a: po(175, 90, 0, -60, 85), b: po(175, 90, 0, 85, 85)
  },
  seatedOhp: {
    id: "seatedOhp", mode: "hipFixed", anchor: { x: 150, y: 252 }, hand: "none", ground: true, toB: "Empuja arriba", toA: "Baja",
    scenery: [{ a: { x: 122, y: 262 }, b: { x: 190, y: 262 }, w: 10 }, { a: { x: 128, y: 260 }, b: { x: 138, y: 150 }, w: 8 }],
    a: po(177, 90, 0, 20, 180), b: po(177, 90, 0, 176, 178)
  },
  legPress: {
    id: "legPress", mode: "hipIK", anchor: { x: 120, y: G - 44 }, hand: "none", ground: true, footPlate: true, legBend: -1,
    toB: "Flexiona", toA: "Empuja",
    scenery: [{ a: { x: 128, y: G - 34 }, b: { x: 62, y: G - 92 }, w: 12 }, { a: { x: 140, y: G }, b: { x: 140, y: G - 28 }, w: 6 }],
    a: po(-125, 0, 0, 70, 90, { ankleX: 234, ankleY: G - 83 }), b: po(-125, 0, 0, 70, 90, { ankleX: 184, ankleY: G - 70 })
  },
  legExtension: {
    id: "legExtension", mode: "hipFixed", anchor: { x: 130, y: 252 }, hand: "none", ground: true, toB: "Extiende", toA: "Baja",
    scenery: [{ a: { x: 100, y: 262 }, b: { x: 200, y: 262 }, w: 10 }, { a: { x: 110, y: 260 }, b: { x: 112, y: 180 }, w: 8 }],
    a: po(176, 90, 0, -80, 100), b: po(176, 90, 85, -80, 100)
  },
  legCurl: {
    id: "legCurl", mode: "hipFixed", anchor: { x: 190, y: 264 }, hand: "none", ground: true, toB: "Flexiona", toA: "Baja",
    scenery: [{ a: { x: 90, y: 282 }, b: { x: 260, y: 282 }, w: 12 }, { a: { x: 100, y: 288 }, b: { x: 100, y: G }, w: 6 }, { a: { x: 250, y: 288 }, b: { x: 250, y: G }, w: 6 }],
    a: po(-90, 90, 90, -80, -100), b: po(-90, 90, 170, -80, -100)
  },
  seatedRow: {
    id: "seatedRow", mode: "hipFixed", anchor: { x: 160, y: 252 }, hand: "none", ground: true, toB: "Tira hacia el abdomen", toA: "Estira",
    cableTo: { x: 318, y: 190 },
    scenery: [{ a: { x: 130, y: 262 }, b: { x: 200, y: 262 }, w: 10 }],
    a: po(175, 90, 20, 85, 85), b: po(178, 90, 20, -70, 80)
  },
  latPulldown: {
    id: "latPulldown", mode: "hipFixed", anchor: { x: 160, y: 252 }, hand: "none", ground: true, toB: "Baja la barra al pecho", toA: "Sube",
    cableTo: { x: 200, y: 48 },
    scenery: [{ a: { x: 132, y: 262 }, b: { x: 200, y: 262 }, w: 10 }],
    a: po(170, 90, 0, 178, 180), b: po(170, 90, 0, -20, 120)
  },
  skullCrusher: {
    id: "skullCrusher", mode: "hipFixed", anchor: { x: 200, y: 264 }, hand: "plate", ground: true, toB: "Baja hacia la frente", toA: "Extiende",
    scenery: [{ a: { x: 95, y: 281 }, b: { x: 235, y: 281 }, w: 12 }, { a: { x: 110, y: 287 }, b: { x: 110, y: G }, w: 6 }, { a: { x: 225, y: 287 }, b: { x: 225, y: G }, w: 6 }],
    a: po(-90, 101, 0, 180, 180), b: po(-90, 101, 0, 175, -25)
  },
  hipThrust: {
    id: "hipThrust", mode: "bridge", anchor: { x: 110, y: 252 }, hand: "none", ground: true, legPlant: { x: 250, bend: -1 }, toB: "Sube la cadera", toA: "Baja",
    scenery: [{ a: { x: 70, y: 272 }, b: { x: 135, y: 272 }, w: 40 }],
    a: po(-126, 0, 0, 70, 70), b: po(-90, 0, 0, 70, 70)
  }
};

/** exerciseId → patrón (+ implemento a mostrar en la mano). */
export const EXERCISE_PATTERN: Record<string, { pattern: string; hand?: "plate" | "dumbbell" | "none" }> = {
  squat: { pattern: "squat" }, front_squat: { pattern: "squat" }, goblet_squat: { pattern: "squat", hand: "dumbbell" },
  hack_squat: { pattern: "squat", hand: "none" }, smith_squat: { pattern: "squat" },
  deadlift: { pattern: "hinge" }, romanian_deadlift: { pattern: "hinge" }, sumo_deadlift: { pattern: "hinge" },
  dumbbell_deadlift: { pattern: "hinge", hand: "dumbbell" },
  lunge: { pattern: "lunge" }, split_squat: { pattern: "lunge" }, dumbbell_lunge: { pattern: "lunge" },
  bulgarian_split: { pattern: "bulgarian" },
  shoulder_press: { pattern: "ohp" }, dumbbell_shoulder_press: { pattern: "ohp", hand: "dumbbell" },
  machine_shoulder_press: { pattern: "seatedOhp" },
  bicep_curl: { pattern: "curl", hand: "plate" }, dumbbell_curl: { pattern: "curl" }, hammer_curl: { pattern: "curl" },
  concentration_curl: { pattern: "curl" }, cable_bicep_curl: { pattern: "curl", hand: "none" }, reverse_curl_bar: { pattern: "curl", hand: "plate" },
  row: { pattern: "bentRow" }, dumbbell_row: { pattern: "bentRow", hand: "dumbbell" }, single_arm_row: { pattern: "bentRow", hand: "dumbbell" },
  upright_row: { pattern: "uprightRow" }, face_pull: { pattern: "facePull" },
  tricep_pushdown: { pattern: "pushdown" }, tricep_rope_pushdown: { pattern: "pushdown" },
  calf_raise: { pattern: "calfRaise" },
  kettlebell_swing: { pattern: "swing" }, dumbbell_swing: { pattern: "swing" },
  lateral_raise: { pattern: "lateralRaise" }, cable_lateral_raise: { pattern: "lateralRaise", hand: "none" },
  jumping_jack: { pattern: "jumpingJack" },
  push_up: { pattern: "pushup" }, diamond_push_up: { pattern: "pushup" }, wide_push_up: { pattern: "pushup" },
  plank: { pattern: "plank" },
  pull_up: { pattern: "pullup" }, chin_up: { pattern: "pullup" }, towel_pull_up: { pattern: "pullup" },
  tricep_dips: { pattern: "dips" },
  hanging_leg_raise: { pattern: "hangingLegRaise" }, hanging_knee_raise: { pattern: "hangingLegRaise" },
  bench_press: { pattern: "benchPress" }, dumbbell_bench_press: { pattern: "benchPress", hand: "dumbbell" },
  smith_press: { pattern: "benchPress" }, decline_press: { pattern: "benchPress" },
  incline_press: { pattern: "inclinePress" }, chest_press_machine: { pattern: "chestMachine" },
  leg_press: { pattern: "legPress" }, leg_press_narrow: { pattern: "legPress" }, leg_press_wide: { pattern: "legPress" },
  leg_extension: { pattern: "legExtension" }, leg_curl: { pattern: "legCurl" },
  seated_row_machine: { pattern: "seatedRow" }, cable_row: { pattern: "seatedRow" },
  lat_pulldown: { pattern: "latPulldown" }, skull_crusher: { pattern: "skullCrusher" },
  hip_thrust: { pattern: "hipThrust" }
};

export function patternForExercise(id: string): { pattern: Pattern; hand: Pattern["hand"] } | null {
  const m = EXERCISE_PATTERN[id];
  const p = m && PATTERNS[m.pattern];
  return p ? { pattern: p, hand: m.hand ?? p.hand } : null;
}
