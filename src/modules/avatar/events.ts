/**
 * events.ts - Marcos especiales que se consiguen una sola vez (y se quedan para siempre):
 *   - De temporada: entrenar X días dentro de una ventana de fechas (Navidad, Año Nuevo, Verano).
 *   - De hito: llegar a X entrenos en total (100, 250).
 * Se evalúa con la ventana de este año y la del anterior, así que si la ventana ya cerró
 * pero cumpliste la meta, igual se desbloquea al abrir la app.
 */
import type { Snapshot } from "@/modules/stats/achievements";
import { dayDiff } from "@/modules/stats/days";
import type { FrameLook } from "./frames";

export interface EventFrame extends FrameLook {
  kind: "season" | "milestone";
  desc: string;
  /** Días de entreno necesarios (dentro de la ventana, o en total si es hito). */
  goal: number;
  /** Ventana anual [mes, día] inicio/fin (1-12). Si fin < inicio, cruza de año. */
  window?: { start: [number, number]; end: [number, number] };
}

export const EVENT_FRAMES: EventFrame[] = [
  { id: "ev_navidad", kind: "season", label: "Navidad Fit", desc: "Entrena 12 días del 1 de dic al 6 de ene",
    goal: 12, window: { start: [12, 1], end: [1, 6] },
    rings: ["#ef4444", "#22c55e", "#fde047"], glow: "#ef4444", gem: true, badge: "mci:pine-tree", animated: true },
  { id: "ev_nuevo", kind: "season", label: "Año Nuevo", desc: "Entrena 15 días en enero",
    goal: 15, window: { start: [1, 1], end: [1, 31] },
    rings: ["#fde047", "#ffffff", "#a78bfa"], glow: "#fde047", gem: true, badge: "mci:firework", animated: true },
  { id: "ev_verano", kind: "season", label: "Verano", desc: "Entrena 25 días del 15 de ene al 15 de mar",
    goal: 25, window: { start: [1, 15], end: [3, 15] },
    rings: ["#fb923c", "#facc15", "#f43f5e"], glow: "#fb923c", gem: true, badge: "mci:white-balance-sunny", animated: false },
  { id: "ev_100", kind: "milestone", label: "Centurión", desc: "Llega a 100 días de entreno",
    goal: 100, rings: ["#ef4444", "#fde047", "#7f1d1d"], glow: "#ef4444", gem: true, badge: "mci:medal", animated: false },
  { id: "ev_250", kind: "milestone", label: "Leyenda de hierro", desc: "Llega a 250 días de entreno",
    goal: 250, rings: ["#e5e7eb", "#ef4444", "#fde047", "#1f2937"], glow: "#fde047", gem: true, badge: "mci:crown", animated: true }
];

export const eventById = (id: string): EventFrame | undefined => EVENT_FRAMES.find((e) => e.id === id);

const pad = (n: number) => String(n).padStart(2, "0");

export interface EventResult {
  def: EventFrame;
  count: number;
  done: boolean;
  /** Ventana actual abierta (solo temporada). */
  active: boolean;
  daysLeft: number | null;
}

function windowFor(def: EventFrame, year: number): { start: string; end: string } {
  const [sm, sd] = def.window!.start, [em, ed] = def.window!.end;
  const crosses = em < sm || (em === sm && ed < sd);
  return { start: `${year}-${pad(sm)}-${pad(sd)}`, end: `${year + (crosses ? 1 : 0)}-${pad(em)}-${pad(ed)}` };
}

const inRange = (days: Set<string>, a: string, b: string): number => {
  let n = 0;
  for (const k of days) if (k >= a && k <= b) n++;
  return n;
};

export function evaluateEvents(s: Snapshot, today: string): EventResult[] {
  const cy = Number(today.slice(0, 4));
  return EVENT_FRAMES.map((def) => {
    if (def.kind === "milestone") {
      const count = s.trainingDays.size;
      return { def, count, done: count >= def.goal, active: false, daysLeft: null };
    }
    let best = 0, active = false, daysLeft: number | null = null, current = 0;
    for (const y of [cy - 1, cy]) {
      const w = windowFor(def, y);
      const c = inRange(s.trainingDays, w.start, w.end);
      best = Math.max(best, c);
      if (today >= w.start && today <= w.end) { active = true; current = c; daysLeft = dayDiff(today, w.end); }
    }
    return { def, count: active ? current : best, done: best >= def.goal, active, daysLeft };
  });
}
