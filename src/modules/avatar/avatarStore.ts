/** avatarStore.ts - Foto de perfil, constancia, marco elegido, títulos y celebración de marcos (persistido). */
import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system";
import { tierForDays, tierById, type FrameId, type FrameTier } from "./frames";
import { bestTitle, titleById, type TitleDef } from "./titles";

const KEY = "aio_avatar_v1";

interface Persisted {
  photoUri: string | null;
  tenureDays: number;
  selectedFrame: FrameId | "auto";
  /** Títulos desbloqueados (no se pierden si baja la constancia). */
  titleIds: string[];
  selectedTitle: string | "auto";
  /** minDays del marco más alto ya celebrado. */
  celebratedDays: number;
}

interface AvatarState extends Persisted {
  loaded: boolean;
  /** Marco recién desbloqueado pendiente de mostrar en la celebración. */
  pendingFrame: FrameId | null;
  load: () => Promise<void>;
  setPhotoFromUri: (srcUri: string) => Promise<void>;
  removePhoto: () => Promise<void>;
  /** Actualiza constancia y títulos; dispara la celebración si hay marco nuevo. */
  syncProgress: (tenureDays: number, unlockedTitles: string[]) => void;
  dismissCelebration: () => void;
  selectFrame: (f: FrameId | "auto") => void;
  selectTitle: (id: string | "auto") => void;
}

const save = (s: Persisted) => {
  AsyncStorage.setItem(KEY, JSON.stringify({
    photoUri: s.photoUri, tenureDays: s.tenureDays, selectedFrame: s.selectedFrame,
    titleIds: s.titleIds, selectedTitle: s.selectedTitle, celebratedDays: s.celebratedDays
  })).catch(() => {});
};

export const useAvatarStore = create<AvatarState>((set, get) => ({
  photoUri: null, tenureDays: 0, selectedFrame: "auto",
  titleIds: ["recluta"], selectedTitle: "auto", celebratedDays: 0,
  loaded: false, pendingFrame: null,

  load: async () => {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw) as Partial<Persisted>;
        set({
          photoUri: p.photoUri ?? null,
          tenureDays: p.tenureDays ?? 0,
          selectedFrame: p.selectedFrame ?? "auto",
          titleIds: p.titleIds?.length ? p.titleIds : ["recluta"],
          selectedTitle: p.selectedTitle ?? "auto",
          celebratedDays: p.celebratedDays ?? 0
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

  syncProgress: (tenureDays, unlockedTitles) => {
    const st = get();
    const merged = Array.from(new Set([...st.titleIds, ...unlockedTitles]));
    const tier = tierForDays(tenureDays);
    const celebrate = !!tier && tier.minDays > st.celebratedDays && st.loaded;
    const titlesChanged = merged.length !== st.titleIds.length;
    if (tenureDays === st.tenureDays && !titlesChanged && !celebrate) return;
    set({ tenureDays, titleIds: merged, pendingFrame: celebrate ? tier!.id : st.pendingFrame });
    save(get());
  },

  dismissCelebration: () => {
    const pending = get().pendingFrame;
    const t = pending ? tierById(pending) : null;
    set({ pendingFrame: null, celebratedDays: t ? Math.max(get().celebratedDays, t.minDays) : get().celebratedDays });
    save(get());
  },

  selectFrame: (f) => { set({ selectedFrame: f }); save(get()); },
  selectTitle: (id) => { set({ selectedTitle: id }); save(get()); }
}));

/** Marco que se muestra: el elegido si está desbloqueado; si no, el más alto ("auto"). */
export function useActiveFrame(): FrameTier | null {
  const days = useAvatarStore((s) => s.tenureDays);
  const sel = useAvatarStore((s) => s.selectedFrame);
  const best = tierForDays(days);
  if (sel === "none") return null;
  if (sel !== "auto") {
    const t = tierById(sel);
    if (t && days >= t.minDays) return t;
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
