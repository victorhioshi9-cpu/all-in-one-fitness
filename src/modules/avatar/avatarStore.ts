/**
 * avatarStore.ts - Foto de perfil, constancia, marco, títulos, XP/nivel, retos semanales y
 * cola de celebraciones (todo persistido en AsyncStorage).
 */
import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system";
import type { Snapshot } from "@/modules/stats/achievements";
import { weekStart } from "@/modules/stats/days";
import { tierForDays, tierById, type FrameId, type FrameLook } from "./frames";
import { evaluateEvents, eventById } from "./events";
import { bestTitle, titleById, unlockedTitleIds, type TitleDef } from "./titles";
import { consistencyDays } from "./frames";
import { derivedXp, levelInfo, type LevelInfo } from "./xp";
import { evaluateChallenges, PERFECT_WEEK_XP } from "./challenges";

const KEY = "aio_avatar_v1";

export type CelebrationEvent =
  | { type: "frame"; frame: FrameId }
  | { type: "event"; id: string }
  | { type: "level"; level: number }
  | { type: "challenge"; label: string; xp: number };

interface Persisted {
  photoUri: string | null;
  tenureDays: number;
  /** "auto", "none", un marco por constancia o un marco de evento. */
  selectedFrame: FrameId | "auto" | string;
  /** Marcos de evento ya conseguidos (para siempre). */
  eventFrames: string[];
  titleIds: string[];
  selectedTitle: string | "auto";
  /** minDays del marco más alto ya celebrado. */
  celebratedDays: number;
  /** XP total (base + retos). */
  xp: number;
  /** XP ganado en retos semanales (se suma al XP base). */
  bonusXp: number;
  /** Retos ya cobrados: "lunes:idReto" y "lunes:perfect". */
  claimed: Record<string, number>;
  /** Nivel más alto ya celebrado (0 = nunca sincronizado). */
  celebratedLevel: number;
}

interface AvatarState extends Persisted {
  loaded: boolean;
  queue: CelebrationEvent[];
  load: () => Promise<void>;
  setPhotoFromUri: (srcUri: string) => Promise<void>;
  removePhoto: () => Promise<void>;
  /** Recalcula constancia, títulos, XP, nivel y retos desde las estadísticas; encola celebraciones. */
  syncFromStats: (snapshot: Snapshot, today: string, healthLoaded?: boolean) => void;
  dismissCelebration: () => void;
  selectFrame: (f: string) => void;
  selectTitle: (id: string | "auto") => void;
}

const save = (s: Persisted) => {
  AsyncStorage.setItem(KEY, JSON.stringify({
    photoUri: s.photoUri, tenureDays: s.tenureDays, selectedFrame: s.selectedFrame, eventFrames: s.eventFrames,
    titleIds: s.titleIds, selectedTitle: s.selectedTitle, celebratedDays: s.celebratedDays,
    xp: s.xp, bonusXp: s.bonusXp, claimed: s.claimed, celebratedLevel: s.celebratedLevel
  })).catch(() => {});
};


type SetFn = (p: Partial<AvatarState>) => void;

function runSync(set: SetFn, get: () => AvatarState, snapshot: Snapshot, today: string, healthLoaded: boolean) {
    const st = get();
    if (!st.loaded) return;

    const tenure = consistencyDays(snapshot.trainingDays, today);
    const wk = weekStart(today);
    const events: CelebrationEvent[] = [];

    // --- Retos de la semana: se cobran solos una vez ---
    const results = evaluateChallenges(snapshot, today);
    const claimed = { ...st.claimed };
    let bonus = st.bonusXp;
    for (const r of results) {
      const k = `${wk}:${r.def.id}`;
      if (r.done && claimed[k] === undefined) {
        claimed[k] = r.def.xp; bonus += r.def.xp;
        events.push({ type: "challenge", label: r.def.title, xp: r.def.xp });
      }
    }
    const pk = `${wk}:perfect`;
    // La semana perfecta espera a que Health Connect termine de cargar (puede añadir retos de pasos/sueño).
    if (healthLoaded && results.every((r) => r.done) && claimed[pk] === undefined) {
      claimed[pk] = PERFECT_WEEK_XP; bonus += PERFECT_WEEK_XP;
      events.push({ type: "challenge", label: "¡Semana perfecta!", xp: PERFECT_WEEK_XP });
    }
    const perfectWeeks = Object.keys(claimed).filter((k) => k.endsWith(":perfect")).length;

    // --- Títulos, XP y nivel ---
    const titleIds = Array.from(new Set([...st.titleIds, ...unlockedTitleIds(snapshot, tenure, { perfectWeeks })]));
    const xp = derivedXp(snapshot) + bonus;
    const level = levelInfo(xp).level;

    // --- Celebraciones (marco, nivel) ---
    let queue = [...st.queue];
    const tier = tierForDays(tenure);
    if (tier && tier.minDays > st.celebratedDays && !queue.some((e) => e.type === "frame")) {
      queue.push({ type: "frame", frame: tier.id });
    }
    let celebratedLevel = st.celebratedLevel;
    if (celebratedLevel === 0) {
      celebratedLevel = level; // primera vez: se guarda el nivel sin celebrar
    } else if (level > celebratedLevel) {
      queue = queue.filter((e) => e.type !== "level");
      queue.push({ type: "level", level });
    }
    // Marcos de evento nuevos (se conservan para siempre)
    const eventFrames = [...st.eventFrames];
    for (const r of evaluateEvents(snapshot, today)) {
      if (r.done && !eventFrames.includes(r.def.id)) {
        eventFrames.push(r.def.id);
        queue.push({ type: "event", id: r.def.id });
      }
    }
    queue = [...queue, ...events];

    set({ tenureDays: tenure, eventFrames, titleIds, xp, bonusXp: bonus, claimed, celebratedLevel, queue });
    save(get());
}

export const useAvatarStore = create<AvatarState>((set, get) => ({
  photoUri: null, tenureDays: 0, selectedFrame: "auto", eventFrames: [],
  titleIds: ["recluta"], selectedTitle: "auto", celebratedDays: 0,
  xp: 0, bonusXp: 0, claimed: {}, celebratedLevel: 0,
  loaded: false, queue: [],

  load: async () => {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw) as Partial<Persisted>;
        set({
          photoUri: p.photoUri ?? null,
          tenureDays: p.tenureDays ?? 0,
          selectedFrame: p.selectedFrame ?? "auto",
          eventFrames: p.eventFrames ?? [],
          titleIds: p.titleIds?.length ? p.titleIds : ["recluta"],
          selectedTitle: p.selectedTitle ?? "auto",
          celebratedDays: p.celebratedDays ?? 0,
          xp: p.xp ?? 0,
          bonusXp: p.bonusXp ?? 0,
          claimed: p.claimed ?? {},
          celebratedLevel: p.celebratedLevel ?? 0
        });
      }
    } catch { /* ignorar */ }
    set({ loaded: true });
  },

  setPhotoFromUri: async (srcUri) => {
    const old = get().photoUri;
    const dest = `${FileSystem.documentDirectory}avatar_${Date.now()}.jpg`;
    await FileSystem.copyAsync({ from: srcUri, to: dest });
    if (old) FileSystem.deleteAsync(old, { idempotent: true }).catch(() => {});
    set({ photoUri: dest });
    save(get());
  },

  removePhoto: async () => {
    const old = get().photoUri;
    if (old) await FileSystem.deleteAsync(old, { idempotent: true }).catch(() => {});
    set({ photoUri: null });
    save(get());
  },

  syncFromStats: (snapshot, today, healthLoaded = true) => {
    // El perfil/XP nunca debe tumbar la app: cualquier fallo se registra en el panel 🐞 y se ignora.
    try { runSync(set, get, snapshot, today, healthLoaded); }
    catch (e) { console.warn("[avatar] syncFromStats falló:", e); }
  },

  dismissCelebration: () => {
    const [first, ...rest] = get().queue;
    const patch: Partial<Persisted> = {};
    if (first?.type === "frame") {
      const t = tierById(first.frame);
      if (t) patch.celebratedDays = Math.max(get().celebratedDays, t.minDays);
    } else if (first?.type === "level") {
      patch.celebratedLevel = Math.max(get().celebratedLevel, first.level);
    }
    set({ ...patch, queue: rest } as any);
    save(get());
  },

  selectFrame: (f) => { set({ selectedFrame: f }); save(get()); },
  selectTitle: (id) => { set({ selectedTitle: id }); save(get()); }
}));

/** Marco que se muestra: el elegido si está desbloqueado; si no, el más alto por constancia ("auto"). */
export function useActiveFrame(): FrameLook | null {
  const days = useAvatarStore((s) => s.tenureDays);
  const sel = useAvatarStore((s) => s.selectedFrame);
  const events = useAvatarStore((s) => s.eventFrames);
  const best = tierForDays(days);
  if (sel === "none") return null;
  if (sel !== "auto") {
    const t = tierById(sel as FrameId);
    if (t && days >= t.minDays) return t;
    const e = eventById(sel);
    if (e && events.includes(e.id)) return e;
  }
  return best;
}

/** Título que se muestra: el elegido si está desbloqueado; si no, el más prestigioso. */
export function useActiveTitle(): TitleDef {
  const ids = useAvatarStore((s) => s.titleIds);
  const sel = useAvatarStore((s) => s.selectedTitle);
  if (sel !== "auto" && ids.includes(sel)) {
    const t = titleById(sel);
    if (t) return t;
  }
  return bestTitle(ids);
}

export function useLevel(): LevelInfo & { xp: number } {
  const xp = useAvatarStore((s) => s.xp);
  return { ...levelInfo(xp), xp };
}
