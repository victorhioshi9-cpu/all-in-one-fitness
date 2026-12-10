/**
 * avatarStore.ts - Foto de perfil, constancia, marco, títulos, XP/nivel/RANGO, retos semanales y
 * cola de celebraciones (todo persistido en AsyncStorage; el progreso va en el respaldo de la nube).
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
import {
  rankIndexForXp, rankInfo, rankLook, rankLookForIndex, mainFromFrameId, isMainUnlocked, mainOf, type RankInfo
} from "./ranks";
import { evaluateChallenges, PERFECT_WEEK_XP } from "./challenges";
import {
  ATTRS, ZERO_ATTRS, attrLevel, computeAttributePoints, maxAttrs,
  type AttrDef, type AttrLevel, type AttrPoints
} from "./attributes";
import { activeMinutes, claimableTiers, pruneBusyKeys, shiftDay } from "./dailyMission";
import {
  COMEBACK_XP, SEASON_COMPLETE_XP, comebackKey, seasonKey, isBonusKey, detectComeback, seasonIndexOf, closedRecently,
  summarizeSeason, seasonFrameById, isSeasonFrameUnlocked, type SeasonSummary
} from "./progression";
import { DEFAULT_SHARE, sanitizeShare, type ShareOptions } from "./shareOptions";

const KEY = "aio_avatar_v1";

export type CelebrationEvent =
  | { type: "frame"; frame: FrameId }
  | { type: "event"; id: string }
  | { type: "level"; level: number }
  | { type: "rank"; index: number }
  | { type: "season"; index: number }
  | { type: "comeback"; rest: number; xp: number }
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
  /** XP más alta alcanzada: el XP/nivel/rango efectivos nunca bajan de aquí (aunque borres datos). */
  xpPeak: number;
  /** Escalón de rango más alto alcanzado (0 = Hierro III … 17 = Titán I). Nunca baja. */
  rankPeak: number;
  /** Escalón de rango ya celebrado (-1 = nunca sincronizado: la primera vez se guarda sin celebrar). */
  celebratedRank: number;
  /** Puntos de los atributos RPG (Fuerza / Resistencia / Disciplina). Solo avanzan: guardan el máximo. */
  attrPoints: AttrPoints;
  /** Última temporada (índice) ya procesada. -1 = nunca sincronizado (no hay resúmenes retroactivos). */
  seasonCursor: number;
  /** Resumen de cada temporada cerrada, por índice. Se guarda al cierre: sobrevive aunque se borren datos. */
  seasonLog: Record<string, SeasonSummary>;
  /** Qué datos aparecen en las tarjetas compartibles. */
  share: ShareOptions;
}

interface AvatarState extends Persisted {
  /** Cambia qué datos aparecen en las tarjetas compartibles. */
  setShareOption: (key: keyof ShareOptions, value: boolean) => void;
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
    xp: s.xp, bonusXp: s.bonusXp, claimed: s.claimed, celebratedLevel: s.celebratedLevel,
    xpPeak: s.xpPeak, rankPeak: s.rankPeak, celebratedRank: s.celebratedRank, attrPoints: s.attrPoints,
    seasonCursor: s.seasonCursor, seasonLog: s.seasonLog, share: s.share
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

    // --- Misión del día ("modo día ocupado"): Chispa 10 min · Normal 30 · Overdrive 60.
    // Se cobra sola, una vez por nivel y día (hoy y ayer, por si entrenaste tarde). Sin castigo si no llegas.
    for (const day of [shiftDay(today, -1), today]) {
      const mins = activeMinutes(snapshot.setsByDay?.[day], snapshot.freeMinutesByDay?.[day]);
      for (const c of claimableTiers(mins, day, claimed)) { claimed[c.key] = c.tier.xp; bonus += c.tier.xp; }
    }
    // Mantiene pequeño el mapa: las misiones del día de hace más de una semana ya no se pueden volver a cobrar.
    const kept = pruneBusyKeys(claimed, today);
    for (const k of Object.keys(claimed)) if (!(k in kept)) delete claimed[k];

    // --- Regreso tras una pausa: se celebra, nunca se castiga la pausa (+25 XP, una vez por regreso) ---
    const comeback = detectComeback(snapshot.trainingDays, today);
    if (comeback && claimed[comebackKey(today)] === undefined) {
      claimed[comebackKey(today)] = COMEBACK_XP; bonus += COMEBACK_XP;
      events.push({ type: "comeback", rest: comeback.restDays, xp: COMEBACK_XP });
    }

    // --- Temporadas de 28 días: al cerrar una se guarda su resumen y se celebra la última cerrada ---
    const curSeason = seasonIndexOf(today);
    let seasonCursor = st.seasonCursor;
    const seasonLog = { ...st.seasonLog };
    const sdata = {
      trainingDays: snapshot.trainingDays, setsByDay: snapshot.setsByDay, volumeByDay: snapshot.volumeByDay,
      minutesByDay: snapshot.freeMinutesByDay, claimed
    };
    /** Guarda el resumen de una temporada cerrada (y cobra el premio de meta una sola vez). */
    const closeSeason = (i: number): boolean => {
      const sum = summarizeSeason(i, sdata);
      if (sum.daysTrained === 0) return false; // una temporada vacía no se registra ni se muestra
      seasonLog[String(i)] = sum;
      if (sum.completed && claimed[seasonKey(sum.start)] === undefined) {
        claimed[seasonKey(sum.start)] = SEASON_COMPLETE_XP; bonus += SEASON_COMPLETE_XP;
      }
      return true;
    };
    if (seasonCursor < 0) {
      seasonCursor = curSeason;
      // Primera vez: sin avalancha de resúmenes antiguos, salvo la temporada que acaba de cerrar (≤ 7 días).
      const prev = curSeason - 1;
      if (prev >= 0 && closedRecently(today, prev) && closeSeason(prev)) events.push({ type: "season", index: prev });
    } else if (curSeason > seasonCursor) {
      let lastClosed: number | null = null;
      for (let i = seasonCursor; i < curSeason; i++) if (closeSeason(i)) lastClosed = i;
      seasonCursor = curSeason;
      if (lastClosed !== null) events.push({ type: "season", index: lastClosed });
    }

    const perfectWeeks = Object.keys(claimed).filter((k) => k.endsWith(":perfect")).length;
    const challengesDone = Object.keys(claimed).filter((k) => !k.endsWith(":perfect") && !isBonusKey(k)).length;

    // --- Atributos RPG: solo avanzan (máximo entre lo guardado y lo calculado) ---
    const attrPoints = maxAttrs(
      st.attrPoints,
      computeAttributePoints({
        totalSets: snapshot.totalSets, totalVolume: snapshot.totalVolume, steps: snapshot.steps,
        trainingDays: snapshot.trainingDays.size, bestStreak: snapshot.streak.best,
        perfectWeeks, challengesDone, free: snapshot.freeByAttr
      })
    );

    // --- Títulos, XP y nivel ---
    const titleIds = Array.from(new Set([...st.titleIds, ...unlockedTitleIds(snapshot, tenure, { perfectWeeks })]));
    // XP efectivo: nunca baja. Si borras entrenos o se pierde el XP de retos, se conserva el máximo alcanzado.
    const xp = Math.max(derivedXp(snapshot) + bonus, st.xpPeak);
    const level = levelInfo(xp).level;
    const rankIdx = Math.max(rankIndexForXp(xp), st.rankPeak);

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
    // Rango: sube por XP acumulada y NUNCA baja (faltar días no cuenta en contra).
    let celebratedRank = st.celebratedRank;
    if (celebratedRank < 0) {
      celebratedRank = rankIdx; // primera vez: se guarda el rango actual sin celebrar (usuarios con XP previa)
    } else if (rankIdx > celebratedRank) {
      queue = queue.filter((e) => e.type !== "rank");
      queue.push({ type: "rank", index: rankIdx });
    }
    // Marcos de evento nuevos (se conservan para siempre)
    const eventFrames = [...st.eventFrames];
    for (const r of evaluateEvents(snapshot, today)) {
      if (r.done && !eventFrames.includes(r.def.id)) {
        eventFrames.push(r.def.id);
        queue.push({ type: "event", id: r.def.id });
      }
    }
    // Un solo aviso pendiente de temporada / regreso: el más reciente reemplaza al anterior.
    for (const t of ["season", "comeback"] as const) {
      if (events.some((e) => e.type === t)) queue = queue.filter((e) => e.type !== t);
    }
    queue = [...queue, ...events];

    set({
      tenureDays: tenure, eventFrames, titleIds, xp, bonusXp: bonus, claimed, celebratedLevel, queue,
      xpPeak: xp, rankPeak: rankIdx, celebratedRank, attrPoints, seasonCursor, seasonLog
    });
    save(get());
}

export const useAvatarStore = create<AvatarState>((set, get) => ({
  photoUri: null, tenureDays: 0, selectedFrame: "auto", eventFrames: [],
  titleIds: ["recluta"], selectedTitle: "auto", celebratedDays: 0,
  xp: 0, bonusXp: 0, claimed: {}, celebratedLevel: 0, xpPeak: 0, rankPeak: 0, celebratedRank: -1, attrPoints: { ...ZERO_ATTRS },
  seasonCursor: -1, seasonLog: {}, share: { ...DEFAULT_SHARE },
  loaded: false, queue: [],

  setShareOption: (key, value) => {
    set({ share: { ...get().share, [key]: value } });
    save(get());
  },

  load: async () => {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw) as Partial<Persisted>;
        // Tras restaurar un respaldo, la ruta de la foto puede no existir en este teléfono.
        let photoUri = p.photoUri ?? null;
        if (photoUri) {
          try { const info = await FileSystem.getInfoAsync(photoUri); if (!info.exists) photoUri = null; }
          catch { /* si no se puede comprobar, se conserva */ }
        }
        set({
          photoUri,
          tenureDays: p.tenureDays ?? 0,
          selectedFrame: p.selectedFrame ?? "auto",
          eventFrames: p.eventFrames ?? [],
          titleIds: p.titleIds?.length ? p.titleIds : ["recluta"],
          selectedTitle: p.selectedTitle ?? "auto",
          celebratedDays: p.celebratedDays ?? 0,
          xp: p.xp ?? 0,
          bonusXp: p.bonusXp ?? 0,
          claimed: p.claimed ?? {},
          celebratedLevel: p.celebratedLevel ?? 0,
          xpPeak: Math.max(p.xpPeak ?? 0, p.xp ?? 0), // guardados antiguos: su XP actual es su pico
          rankPeak: Math.max(p.rankPeak ?? 0, rankIndexForXp(Math.max(p.xpPeak ?? 0, p.xp ?? 0))),
          celebratedRank: p.celebratedRank ?? -1,
          attrPoints: maxAttrs(ZERO_ATTRS, p.attrPoints),
          seasonCursor: typeof p.seasonCursor === "number" ? p.seasonCursor : -1,
          seasonLog: p.seasonLog && typeof p.seasonLog === "object" ? p.seasonLog : {},
          share: sanitizeShare(p.share)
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
    } else if (first?.type === "rank") {
      patch.celebratedRank = Math.max(get().celebratedRank, first.index);
    }
    set({ ...patch, queue: rest } as any);
    save(get());
  },

  selectFrame: (f) => { set({ selectedFrame: f }); save(get()); },
  selectTitle: (id) => { set({ selectedTitle: id }); save(get()); }
}));

/**
 * Marco que se muestra. Lo decide una función pura (testeable):
 *  - "none" → ninguno · "auto" → el de tu rango actual (con insignia III/II/I).
 *  - Un marco de rango principal ya alcanzado, un marco de constancia vigente o un marco de evento conseguido.
 *  - Si lo elegido ya no está disponible (p. ej. constancia perdida), se vuelve al marco de rango: nunca queda vacío.
 */
export function resolveActiveFrame(
  sel: FrameId | "auto" | string, tenureDays: number, eventFrames: string[], rankPeak: number, seasonsDone = 0
): FrameLook | null {
  if (sel === "none") return null;
  const current = rankLookForIndex(rankPeak);
  if (sel !== "auto") {
    const m = mainFromFrameId(sel);
    if (m >= 0 && isMainUnlocked(m, rankPeak)) return m === mainOf(rankPeak) ? current : rankLook(m);
    const sf = seasonFrameById(sel);
    if (sf && isSeasonFrameUnlocked(sf, seasonsDone)) return sf;
    const t = tierById(sel as FrameId);
    if (t && tenureDays >= t.minDays) return t;
    const e = eventById(sel);
    if (e && eventFrames.includes(e.id)) return e;
  }
  return current;
}

export function useActiveFrame(): FrameLook | null {
  const days = useAvatarStore((s) => s.tenureDays);
  const sel = useAvatarStore((s) => s.selectedFrame);
  const events = useAvatarStore((s) => s.eventFrames);
  const peak = useAvatarStore((s) => s.rankPeak);
  const log = useAvatarStore((s) => s.seasonLog);
  return resolveActiveFrame(sel, days, events, peak, countCompletedSeasons(log));
}

/** Temporadas cerradas con la meta cumplida (desbloquean los marcos de temporada). */
export const countCompletedSeasons = (log: Record<string, SeasonSummary>): number =>
  Object.values(log ?? {}).filter((s) => s && s.completed).length;

export function useSeasonsDone(): number {
  return countCompletedSeasons(useAvatarStore((s) => s.seasonLog));
}

export interface AttrInfo extends AttrLevel { def: AttrDef }

/** Los tres atributos RPG con su nivel y progreso. */
export function useAttributes(): AttrInfo[] {
  const pts = useAvatarStore((s) => s.attrPoints);
  return ATTRS.map((def) => ({ def, ...attrLevel(pts[def.id]) }));
}

/** Rango actual (nunca menor que el más alto alcanzado). */
export function useRank(): RankInfo {
  const xp = useAvatarStore((s) => s.xp);
  const peak = useAvatarStore((s) => s.rankPeak);
  return rankInfo(xp, peak);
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
