/**
 * titles.ts - Títulos que se muestran bajo el nombre (se ganan con constancia y logros).
 * `rank` más alto = más prestigioso (el modo automático muestra el más alto desbloqueado).
 */
import type { Snapshot } from "@/modules/stats/achievements";

export interface TitleDef {
  id: string;
  label: string;
  hint: string;
  rank: number;
  test: (s: Snapshot, tenureDays: number) => boolean;
}

export const TITLES: TitleDef[] = [
  { id: "recluta",    label: "Recluta",                  hint: "Empieza a entrenar",                 rank: 0,  test: () => true },
  { id: "semana",     label: "Semana de fuego",          hint: "7 días seguidos entrenando",         rank: 10, test: (s) => s.streak.best >= 7 },
  { id: "explorador", label: "Explorador",               hint: "Prueba 30 ejercicios distintos",     rank: 12, test: (s) => s.distinctExercises >= 30 },
  { id: "maquina",    label: "Máquina semanal",          hint: "5 entrenos en una semana",           rank: 14, test: (s) => s.maxSessionsInWeek >= 5 },
  { id: "constante",  label: "Constante",                hint: "30 días de constancia",              rank: 20, test: (_s, d) => d >= 30 },
  { id: "club100",    label: "Club de los 100",          hint: "Un 1RM estimado de 100 kg o más",    rank: 22, test: (s) => s.best1rm >= 100 },
  { id: "hierro",     label: "Hábito de hierro",         hint: "30 días seguidos entrenando",        rank: 25, test: (s) => s.streak.best >= 30 },
  { id: "disciplina", label: "Disciplinado",             hint: "45 días de constancia",              rank: 30, test: (_s, d) => d >= 45 },
  { id: "toneladas",  label: "Levantador de toneladas",  hint: "100 000 kg de volumen total",        rank: 32, test: (s) => s.totalVolume >= 100_000 },
  { id: "imparable",  label: "Imparable",                hint: "60 días de constancia",              rank: 40, test: (_s, d) => d >= 60 },
  { id: "elite",      label: "Élite",                    hint: "75 días de constancia",              rank: 50, test: (_s, d) => d >= 75 },
  { id: "titan",      label: "Titán",                    hint: "500 000 kg de volumen total",        rank: 55, test: (s) => s.totalVolume >= 500_000 },
  { id: "leyenda",    label: "Leyenda",                  hint: "90 días de constancia",              rank: 60, test: (_s, d) => d >= 90 }
];

export const titleById = (id: string): TitleDef | undefined => TITLES.find((t) => t.id === id);

export function unlockedTitleIds(s: Snapshot, tenureDays: number): string[] {
  return TITLES.filter((t) => t.test(s, tenureDays)).map((t) => t.id);
}

export function bestTitle(ids: string[]): TitleDef {
  const list = TITLES.filter((t) => ids.includes(t.id));
  return list.sort((a, b) => b.rank - a.rank)[0] ?? TITLES[0];
}
