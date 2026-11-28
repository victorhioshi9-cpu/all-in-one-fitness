/**
 * skeleton.ts - Cinemática 2D del muñeco de movimiento (TS puro, sin React).
 * ----------------------------------------------------------------------------
 * Convención de ángulos (grados): se miden desde "ABAJO" (0°), positivo hacia la
 * DERECHA de la pantalla (la figura mira a la derecha). dir(a) = (sin a, cos a)
 * con Y hacia abajo:  0=abajo · 90=adelante · 180=arriba · -90=atrás.
 *
 *   torso : dirección cadera→hombro   (180 = erguido; 140 = inclinado 40° adelante)
 *   thigh : cadera→rodilla            shank: rodilla→tobillo
 *   ua    : hombro→codo               fa   : codo→muñeca
 *
 * Modos (qué punto queda fijo en el espacio):
 *   stand    pie fijo, la cadena sube (sentadilla, curl, press de pie…)
 *   floor    pie fijo + manos fijas en el suelo con IK de brazos (flexiones, plancha)
 *   hang     muñeca fija en la barra, el cuerpo cuelga (dominadas, fondos)
 *   hipFixed cadera fija (banco, máquinas sentado: press, prensa, extensión…)
 *   bridge   hombro fijo en el banco, pie fijo, IK de piernas (hip thrust)
 *   front    vista frontal simétrica (elevaciones laterales, jumping jack)
 */
export type P = { x: number; y: number };

export const CANVAS = { w: 320, h: 340, ground: 322 } as const;
export const DIM = { torso: 78, thigh: 62, shank: 60, ua: 44, fa: 42, foot: 18, neck: 8, head: 13 } as const;

export type Part = "torso" | "thigh" | "shank" | "ua" | "fa" | "foot" | "head";

export interface Pose {
  torso: number; thigh: number; shank: number; ua: number; fa: number;
  /** Pierna libre (FK) — patada, rodilla alta… */
  thigh2?: number; shank2?: number;
  /** Talones/cuerpo elevados (px) — elevación de gemelos, saltos. */
  lift?: number;
  /** Modo "split" (zancadas): posición de la cadera respecto al tobillo delantero. */
  hipDx?: number; hipH?: number;
  /** Modo "hipIK" (prensa): posición absoluta del tobillo. */
  ankleX?: number; ankleY?: number;
}

export type HandProp = "plate" | "dumbbell" | "bar" | "none";

export interface Pattern {
  id: string;
  mode: "stand" | "floor" | "hang" | "hipFixed" | "bridge" | "front" | "split" | "hipIK";
  /** Punto fijo (según el modo: pie, muñeca, cadera u hombro). */
  anchor: P;
  /** Posición inicial (a) y final (b) del recorrido. */
  a: Pose; b: Pose;
  toB: string; toA: string;       // verbos: "Baja" / "Sube"
  hand?: HandProp;
  /** Barra/mancuerna aferrada a: la muñeca (defecto) o el hombro con un desplazamiento. */
  handAtShoulder?: P;
  /** Banco, asiento, cajón…: líneas gruesas (a→b, grosor w) dibujadas detrás del muñeco. */
  scenery?: { a: P; b: P; w: number }[];
  /** false = sin línea de suelo (ejercicios colgados). */
  ground?: boolean;
  /** Placa de pie de la prensa (línea perpendicular a la pierna en el tobillo). */
  footPlate?: boolean;
  cableTo?: P;                                  // polea: línea desde la muñeca
  /** IK de la pierna trasera (zancada): tobillo fijo a dx del ancla. */
  rearPlant?: { dx: number; lift?: number; bend: 1 | -1 };
  /** IK de piernas en puente (hip thrust): tobillo fijo. */
  legPlant?: { x: number; bend: 1 | -1 };
  /** Sentido de flexión de la rodilla en modo hipIK. */
  legBend?: 1 | -1;
  /** Manos fijas en el suelo (flexiones): se calcula desde el hombro de la pose a. */
  handsPlant?: { bend: 1 | -1 };
  /** Ejercicio isométrico: solo "respira". */
  isometric?: boolean;
}

export interface Seg { a: P; b: P; part: Part }
export interface Drawing {
  segs: Seg[];
  head: { c: P; r: number };
  wrist: P; shoulder: P;
  /** Todas las muñecas (en vista frontal hay dos) para dibujar mancuernas. */
  wrists: P[];
  ankle?: P;
  dimSegs?: Seg[];     // pierna trasera (se dibuja más tenue)
}

const rad = (d: number) => (d * Math.PI) / 180;
const dir = (a: number): P => ({ x: Math.sin(rad(a)), y: Math.cos(rad(a)) });
const add = (p: P, d: P, k: number): P => ({ x: p.x + d.x * k, y: p.y + d.y * k });

/** Articulación intermedia de un brazo/pierna de 2 huesos que alcanza `target`. */
export function ik2(p0: P, target: P, l1: number, l2: number, bend: 1 | -1): P {
  let dx = target.x - p0.x, dy = target.y - p0.y;
  let d = Math.hypot(dx, dy);
  if (d < 1e-6) { dx = 0; dy = 1; d = 1; }
  const ux = dx / d, uy = dy / d;
  const dd = Math.min(d, l1 + l2 - 0.01);
  const a = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  return { x: p0.x + ux * a + -uy * h * bend, y: p0.y + uy * a + ux * h * bend };
}

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const l = (x: number, y: number) => x + (y - x) * t;
  const o = (x?: number, y?: number) => (x === undefined && y === undefined ? undefined : l(x ?? y!, y ?? x!));
  return {
    torso: l(a.torso, b.torso), thigh: l(a.thigh, b.thigh), shank: l(a.shank, b.shank),
    ua: l(a.ua, b.ua), fa: l(a.fa, b.fa),
    thigh2: o(a.thigh2, b.thigh2), shank2: o(a.shank2, b.shank2), lift: o(a.lift, b.lift),
    hipDx: o(a.hipDx, b.hipDx), hipH: o(a.hipH, b.hipH), ankleX: o(a.ankleX, b.ankleX), ankleY: o(a.ankleY, b.ankleY)
  };
}

function armsFrom(shoulder: P, p: Pose) {
  const elbow = add(shoulder, dir(p.ua), DIM.ua);
  const wrist = add(elbow, dir(p.fa), DIM.fa);
  return { elbow, wrist };
}

/** Pose → puntos y segmentos listos para dibujar. */
export function solve(pt: Pattern, p: Pose): Drawing {
  if (pt.mode === "front") return solveFront(pt, p);
  const G = CANVAS.ground;
  let ankle!: P, knee!: P, hip!: P, shoulder!: P, elbow!: P, wrist!: P;
  const lift = p.lift ?? 0;
  let leg2: { knee: P; ankle: P } | null = null;

  switch (pt.mode) {
    case "stand":
    case "floor": {
      ankle = { x: pt.anchor.x, y: pt.anchor.y - lift };
      knee = add(ankle, dir(p.shank), -DIM.shank);
      hip = add(knee, dir(p.thigh), -DIM.thigh);
      shoulder = add(hip, dir(p.torso), DIM.torso);
      if (pt.mode === "floor" && pt.handsPlant) {
        const base = solveBodyShoulderX(pt);
        wrist = { x: base, y: G - 4 };
        elbow = ik2(shoulder, wrist, DIM.ua, DIM.fa, pt.handsPlant.bend);
      } else ({ elbow, wrist } = armsFrom(shoulder, p));
      if (pt.rearPlant) {
        const a2 = { x: pt.anchor.x - pt.rearPlant.dx, y: pt.anchor.y - (pt.rearPlant.lift ?? 0) };
        leg2 = { knee: ik2(hip, a2, DIM.thigh, DIM.shank, pt.rearPlant.bend), ankle: a2 };
      } else if (p.thigh2 !== undefined && p.shank2 !== undefined) {
        const k2 = add(hip, dir(p.thigh2), DIM.thigh);
        leg2 = { knee: k2, ankle: add(k2, dir(p.shank2), DIM.shank) };
      }
      break;
    }
    case "hang": {
      wrist = { ...pt.anchor };
      elbow = add(wrist, dir(p.fa), -DIM.fa);
      shoulder = add(elbow, dir(p.ua), -DIM.ua);
      hip = add(shoulder, dir(p.torso), -DIM.torso);
      knee = add(hip, dir(p.thigh), DIM.thigh);
      ankle = add(knee, dir(p.shank), DIM.shank);
      break;
    }
    case "hipFixed": {
      hip = { ...pt.anchor };
      shoulder = add(hip, dir(p.torso), DIM.torso);
      knee = add(hip, dir(p.thigh), DIM.thigh);
      ankle = add(knee, dir(p.shank), DIM.shank);
      ({ elbow, wrist } = armsFrom(shoulder, p));
      break;
    }
    case "split": {
      ankle = { x: pt.anchor.x, y: pt.anchor.y };
      hip = { x: ankle.x + (p.hipDx ?? 0), y: ankle.y - (p.hipH ?? 100) };
      knee = ik2(hip, ankle, DIM.thigh, DIM.shank, -1);
      shoulder = add(hip, dir(p.torso), DIM.torso);
      ({ elbow, wrist } = armsFrom(shoulder, p));
      if (pt.rearPlant) {
        const a2 = { x: pt.anchor.x - pt.rearPlant.dx, y: pt.anchor.y - (pt.rearPlant.lift ?? 0) };
        leg2 = { knee: ik2(hip, a2, DIM.thigh, DIM.shank, pt.rearPlant.bend), ankle: a2 };
      }
      break;
    }
    case "hipIK": {
      hip = { ...pt.anchor };
      shoulder = add(hip, dir(p.torso), DIM.torso);
      ankle = { x: p.ankleX ?? hip.x + 100, y: p.ankleY ?? hip.y };
      knee = ik2(hip, ankle, DIM.thigh, DIM.shank, pt.legBend ?? -1);
      ({ elbow, wrist } = armsFrom(shoulder, p));
      break;
    }
    case "bridge": {
      shoulder = { ...pt.anchor };
      hip = add(shoulder, dir(p.torso), -DIM.torso);
      ankle = { x: pt.legPlant!.x, y: G - 10 };
      knee = ik2(hip, ankle, DIM.thigh, DIM.shank, pt.legPlant!.bend);
      ({ elbow, wrist } = armsFrom(shoulder, p));
      break;
    }
  }

  let toe: P;
  if (pt.mode === "floor") {
    toe = { x: ankle.x - 3, y: G - 2 };
  } else if (pt.mode === "stand" || pt.mode === "bridge" || pt.mode === "split") {
    const drop = Math.max(0, G - 2 - ankle.y);
    toe = { x: ankle.x + Math.sqrt(Math.max(16, DIM.foot * DIM.foot - drop * drop)), y: G - 2 };
  } else {
    toe = add(ankle, dir(p.shank + 90), DIM.foot);   // pie colgando / sobre placa
  }
  const neck = add(shoulder, dir(p.torso), DIM.neck);
  const headC = add(shoulder, dir(p.torso), DIM.neck + DIM.head);

  const segs: Seg[] = [
    { a: ankle, b: toe, part: "foot" },
    { a: knee, b: ankle, part: "shank" },
    { a: hip, b: knee, part: "thigh" },
    { a: hip, b: shoulder, part: "torso" },
    { a: shoulder, b: elbow, part: "ua" },
    { a: elbow, b: wrist, part: "fa" },
    { a: shoulder, b: neck, part: "torso" }
  ];
  let dimSegs: Seg[] | undefined;
  if (leg2) {
    dimSegs = [
      { a: hip, b: leg2.knee, part: "thigh" },
      { a: leg2.knee, b: leg2.ankle, part: "shank" },
      { a: leg2.ankle, b: { x: leg2.ankle.x + DIM.foot, y: Math.min(G - 2, leg2.ankle.y + 3) }, part: "foot" }
    ];
  }
  return { segs, dimSegs, head: { c: headC, r: DIM.head }, wrist, wrists: [wrist], shoulder, ankle };
}

let shoulderXCache = new Map<string, number>();
function solveBodyShoulderX(pt: Pattern): number {
  const hit = shoulderXCache.get(pt.id);
  if (hit !== undefined) return hit;
  const p = pt.a;
  const ankle = { x: pt.anchor.x, y: pt.anchor.y - (p.lift ?? 0) };
  const knee = add(ankle, dir(p.shank), -DIM.shank);
  const hip = add(knee, dir(p.thigh), -DIM.thigh);
  const sh = add(hip, dir(p.torso), DIM.torso);
  shoulderXCache.set(pt.id, sh.x);
  return sh.x;
}

/** Vista frontal simétrica. Ángulos: separación respecto al cuerpo (0 = pegado). */
function solveFront(pt: Pattern, p: Pose): Drawing {
  const G = CANVAS.ground;
  const cx = pt.anchor.x;
  const jump = p.lift ?? 0;
  const hipC = { x: cx, y: G - 10 - DIM.shank - DIM.thigh - jump };
  const shC = { x: cx, y: hipC.y - DIM.torso };
  const segs: Seg[] = [];
  const hw = 12, sw = 24;
  segs.push({ a: hipC, b: shC, part: "torso" });
  segs.push({ a: { x: cx - sw, y: shC.y }, b: { x: cx + sw, y: shC.y }, part: "torso" });
  segs.push({ a: { x: cx - hw, y: hipC.y }, b: { x: cx + hw, y: hipC.y }, part: "torso" });
  let wristR = shC;
  const wrists: P[] = [];
  for (const s of [1, -1]) {
    const sh = { x: cx + s * sw, y: shC.y };
    const el = { x: sh.x + s * Math.sin(rad(p.ua)) * DIM.ua, y: sh.y + Math.cos(rad(p.ua)) * DIM.ua };
    const wr = { x: el.x + s * Math.sin(rad(p.fa)) * DIM.fa, y: el.y + Math.cos(rad(p.fa)) * DIM.fa };
    segs.push({ a: sh, b: el, part: "ua" }, { a: el, b: wr, part: "fa" });
    wrists.push(wr);
    if (s === 1) wristR = wr;
    const hp = { x: cx + s * hw, y: hipC.y };
    const kn = { x: hp.x + s * Math.sin(rad(p.thigh)) * DIM.thigh, y: hp.y + Math.cos(rad(p.thigh)) * DIM.thigh };
    const an = { x: kn.x + s * Math.sin(rad(p.shank)) * DIM.shank, y: kn.y + Math.cos(rad(p.shank)) * DIM.shank };
    segs.push({ a: hp, b: kn, part: "thigh" }, { a: kn, b: an, part: "shank" },
      { a: an, b: { x: an.x + s * 12, y: an.y + 4 }, part: "foot" });
  }
  const headC = { x: cx, y: shC.y - DIM.neck - DIM.head };
  segs.push({ a: shC, b: { x: cx, y: shC.y - DIM.neck }, part: "torso" });
  return { segs, head: { c: headC, r: DIM.head }, wrist: wristR, wrists, shoulder: shC };
}
