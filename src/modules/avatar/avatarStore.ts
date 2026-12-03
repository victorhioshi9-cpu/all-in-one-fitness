/** avatarStore.ts - Foto de perfil, días de constancia y marco elegido (persistido). */
import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system";
import { tierForDays, tierById, type FrameId, type FrameTier } from "./frames";

const KEY = "aio_avatar_v1";

interface Persisted { photoUri: string | null; tenureDays: number; selectedFrame: FrameId | "auto" }

interface AvatarState extends Persisted {
  loaded: boolean;
  load: () => Promise<void>;
  setPhotoFromUri: (srcUri: string) => Promise<void>;
  removePhoto: () => Promise<void>;
  setTenure: (days: number) => void;
  selectFrame: (f: FrameId | "auto") => void;
}

const save = (s: Persisted) => {
  AsyncStorage.setItem(KEY, JSON.stringify({
    photoUri: s.photoUri, tenureDays: s.tenureDays, selectedFrame: s.selectedFrame
  })).catch(() => {});
};

export const useAvatarStore = create<AvatarState>((set, get) => ({
  photoUri: null, tenureDays: 0, selectedFrame: "auto", loaded: false,

  load: async () => {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw) as Partial<Persisted>;
        set({
          photoUri: p.photoUri ?? null,
          tenureDays: p.tenureDays ?? 0,
          selectedFrame: p.selectedFrame ?? "auto"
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

  setTenure: (days) => {
    if (days === get().tenureDays) return;
    set({ tenureDays: days });
    save(get());
  },

  selectFrame: (f) => { set({ selectedFrame: f }); save(get()); }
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
