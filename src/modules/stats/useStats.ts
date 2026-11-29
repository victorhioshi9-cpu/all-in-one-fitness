/** useStats.ts - Hooks que comparten la carga de estadísticas y los logros entre pantallas. */
import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { loadStats, loadUnlocked, saveUnlocked, type StatsBundle } from "./statsRepo";
import { evaluateAchievements, newlyReached, type AchievementDef, type AchievementState } from "./achievements";

export function useStats(): { bundle: StatsBundle | null; loading: boolean; refresh: () => void } {
  const [bundle, setBundle] = useState<StatsBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const alive = useRef(true);

  const run = useCallback(async (force: boolean) => {
    setLoading(true);
    try {
      const b = await loadStats((partial) => { if (alive.current) setBundle(partial); }, force);
      if (alive.current) setBundle(b);
    } catch (err) {
      console.warn("[useStats] falló:", err);
    } finally {
      if (alive.current) setLoading(false);
    }
  }, []);

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useFocusEffect(useCallback(() => { run(false); }, [run]));
  return { bundle, loading, refresh: () => run(true) };
}

export function useAchievements(bundle: StatsBundle | null): {
  states: AchievementState[]; fresh: AchievementDef[]; dismissFresh: () => void;
} {
  const [stored, setStored] = useState<Record<string, number> | null>(null);
  const [fresh, setFresh] = useState<AchievementDef[]>([]);

  useEffect(() => { loadUnlocked().then(setStored); }, []);

  const states = bundle && stored ? evaluateAchievements(bundle.snapshot, stored) : [];

  // Detecta logros nuevos y los guarda (solo cuando ya cargó Health Connect, para no fallar por datos parciales).
  useEffect(() => {
    if (!bundle || !stored || !bundle.healthLoaded) return;
    const reached = newlyReached(evaluateAchievements(bundle.snapshot, stored), stored);
    if (reached.length === 0) return;
    const now = Date.now();
    const next = { ...stored };
    reached.forEach((d) => { next[d.id] = now; });
    setStored(next);
    saveUnlocked(next);
    setFresh(reached);
  }, [bundle, stored]);

  return { states, fresh, dismissFresh: () => setFresh([]) };
}
