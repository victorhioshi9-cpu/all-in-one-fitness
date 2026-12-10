/**
 * Pruebas de temporadas, modo fantasma y regreso tras pausa.
 * Ejecutar: node --experimental-strip-types --no-warnings scripts/test-progression.ts
 */
import {
  SEASON_DAYS, SEASON_ANCHOR, SEASON_GOAL_DAYS, dayNumber, shiftDay, seasonIndexOf, seasonStart, seasonEnd, seasonInfo,
  summarizeSeason, closedRecently, SEASON_GRACE_DAYS, SEASON_FRAMES, seasonFrameById, isSeasonFrameUnlocked, detectComeback, compareGhost,
  comebackKey, seasonKey, isBonusKey, COMEBACK_XP, SEASON_COMPLETE_XP
} from "../src/modules/avatar/progression.ts";

let pass = 0, fail = 0;
function eq(label: string, got: unknown, want: unknown) {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else { fail++; console.log(`FALLA: ${label}\n   obtenido: ${JSON.stringify(got)}\n   esperado: ${JSON.stringify(want)}`); }
}

// ---------------- fechas ----------------
eq("dayNumber consecutivo", dayNumber("2026-03-01") - dayNumber("2026-02-28"), 1);
eq("shiftDay cruza mes/año/bisiesto", [shiftDay("2026-12-31", 1), shiftDay("2024-03-01", -1), shiftDay("2026-03-01", -1)], ["2027-01-01", "2024-02-29", "2026-02-28"]);
eq("el ancla es lunes", new Date(SEASON_ANCHOR + "T00:00:00Z").getUTCDay(), 1);

// ---------------- temporadas ----------------
eq("28 días, meta 12", [SEASON_DAYS, SEASON_GOAL_DAYS], [28, 12]);
eq("temporada 1 empieza en el ancla", [seasonIndexOf("2026-01-05"), seasonStart(0), seasonEnd(0)], [0, "2026-01-05", "2026-02-01"]);
eq("último día de la temporada 1", seasonIndexOf("2026-02-01"), 0);
eq("primer día de la temporada 2 (borde exacto)", [seasonIndexOf("2026-02-02"), seasonStart(1)], [1, "2026-02-02"]);
eq("cada temporada empieza en lunes", [0, 1, 5, 11, 40].every((i) => new Date(seasonStart(i) + "T00:00:00Z").getUTCDay() === 1), true);
eq("cada temporada termina en domingo", [0, 1, 5, 11, 40].every((i) => new Date(seasonEnd(i) + "T00:00:00Z").getUTCDay() === 0), true);
eq("temporadas contiguas sin huecos ni solapes", [0, 3, 9].every((i) => dayNumber(seasonStart(i + 1)) - dayNumber(seasonEnd(i)) === 1), true);
eq("antes del ancla = temporada 1 (no negativa)", seasonIndexOf("2025-06-01"), 0);
const si = seasonInfo("2026-12-06");
eq("6-dic-2026 es el ÚLTIMO día de la temporada 12", [si.number, si.start, si.end, si.dayOfSeason, si.daysLeft, si.label], [12, "2026-11-09", "2026-12-06", 28, 0, "Temporada 12"]);
eq("rango visible", si.rangeLabel, "9 nov – 6 dic");
const sn = seasonInfo("2026-12-07");
eq("7-dic-2026 (lunes) abre la temporada 13", [sn.number, sn.start, sn.end, sn.dayOfSeason, sn.daysLeft, sn.rangeLabel], [13, "2026-12-07", "2027-01-03", 1, 27, "7 dic – 3 ene"]);
const first = seasonInfo("2026-01-05"), last = seasonInfo("2026-02-01");
eq("primer día: día 1 y quedan 27", [first.dayOfSeason, first.daysLeft], [1, 27]);
eq("último día: día 28 y quedan 0", [last.dayOfSeason, last.daysLeft], [28, 0]);
eq("días + restantes = 28 siempre", ["2026-01-05", "2026-03-17", "2026-12-06", "2027-07-04"].every((d) => { const s = seasonInfo(d); return s.dayOfSeason + s.daysLeft === 28; }), true);

// ---------------- ventana de gracia (primera sincronización) ----------------
eq("gracia de 7 días", SEASON_GRACE_DAYS, 7);
eq("la temporada 12 terminó el 6-dic: el 7-dic cuenta como recién cerrada", closedRecently("2026-12-07", 11), true);
eq("hasta 7 días después sigue contando (13-dic)", closedRecently("2026-12-13", 11), true);
eq("8 días después ya no (14-dic)", closedRecently("2026-12-14", 11), false);
eq("el mismo día del cierre aún no cerró (6-dic)", closedRecently("2026-12-06", 11), false);
eq("una temporada vieja no cuenta", closedRecently("2026-12-07", 9), false);

// ---------------- resumen de temporada ----------------
const idx = 11; // 9-nov … 6-dic 2026
const dayList = ["2026-11-09", "2026-11-10", "2026-11-11", "2026-11-13", "2026-11-14", "2026-11-08", "2026-12-07"]; // 2 fuera de la ventana
const sum = summarizeSeason(idx, {
  trainingDays: dayList,
  setsByDay: { "2026-11-09": 10, "2026-11-10": 12, "2026-11-08": 99, "2026-12-07": 99 },
  volumeByDay: { "2026-11-09": 4000, "2026-11-10": 5000.6, "2026-11-08": 9999 },
  minutesByDay: { "2026-11-11": 20, "2026-12-07": 500 },
  claimed: {
    "2026-11-09:train4": 150, "2026-11-09:perfect": 200, "2026-11-10:busy_chispa": 5,
    "2026-11-13:comeback": 25, "2026-11-09:season": 100, "2026-11-02:sets60": 120 // última: semana anterior, fuera
  }
});
eq("días entrenados solo dentro de la ventana", sum.daysTrained, 5);
eq("series y volumen solo de la ventana", [sum.sets, sum.volumeKg], [22, 9001]);
eq("minutos = series×2,5 + libres", sum.minutes, Math.round(22 * 2.5 + 20));
eq("mejor racha dentro de la temporada (9, 10 y 11-nov = 3)", sum.bestRun, 3);
eq("retos y semanas perfectas (sin bonos de misión/regreso/temporada)", [sum.challenges, sum.perfectWeeks, sum.challengeXp], [1, 1, 350]);
eq("no completada con 5 de 12", [sum.completed, sum.goalDays], [false, 12]);
const full = summarizeSeason(idx, { trainingDays: Array.from({ length: 12 }, (_, i) => shiftDay("2026-11-09", i * 2)) });
eq("12 días = completada (borde exacto)", full.completed, true);
eq("11 días = no completada", summarizeSeason(idx, { trainingDays: Array.from({ length: 11 }, (_, i) => shiftDay("2026-11-09", i)) }).completed, false);
eq("sin datos no rompe", summarizeSeason(idx, {}), { index: 11, number: 12, start: "2026-11-09", end: "2026-12-06", daysTrained: 0, goalDays: 12, completed: false, sets: 0, volumeKg: 0, minutes: 0, bestRun: 0, challenges: 0, perfectWeeks: 0, challengeXp: 0 });
eq("valores basura no rompen", summarizeSeason(idx, { setsByDay: { "2026-11-10": NaN, "2026-11-11": -4 } as any }).sets, 0);
eq("racha con huecos", summarizeSeason(idx, { trainingDays: ["2026-11-10", "2026-11-11", "2026-11-13", "2026-11-14", "2026-11-15", "2026-11-16"] }).bestRun, 4);

// ---------------- marcos de temporada ----------------
eq("4 marcos de temporada con ids únicos", new Set(SEASON_FRAMES.map((f) => f.id)).size, 4);
eq("se desbloquean por temporadas completadas (1, 3, 6, 12)", SEASON_FRAMES.map((f) => f.needs), [1, 3, 6, 12]);
eq("desbloqueo", [0, 1, 2, 3, 12].map((n) => SEASON_FRAMES.filter((f) => isSeasonFrameUnlocked(f, n)).length), [0, 1, 1, 2, 4]);
eq("búsqueda por id", [seasonFrameById("season_6")?.needs, seasonFrameById("rank_oro")], [6, undefined]);
eq("ningún id choca con rangos, constancia o eventos", SEASON_FRAMES.every((f) => f.id.startsWith("season_")), true);
eq("cada marco tiene ≥ 2 anillos", SEASON_FRAMES.every((f) => f.rings.length >= 2), true);

// ---------------- bonos / claves ----------------
eq("claves de bono", [comebackKey("2026-12-05"), seasonKey("2026-11-09")], ["2026-12-05:comeback", "2026-11-09:season"]);
eq("isBonusKey", ["2026-12-05:busy_chispa", "2026-12-05:comeback", "2026-11-09:season", "2026-11-09:train4", "2026-11-09:perfect"].map(isBonusKey), [true, true, true, false, false]);
eq("montos", [COMEBACK_XP, SEASON_COMPLETE_XP], [25, 100]);

// ---------------- regreso tras una pausa ----------------
const T = "2026-12-10";
eq("vuelve tras 9 días de descanso", detectComeback(["2026-11-30", T], T), { restDays: 9 });
eq("7 días de descanso exactos = regreso (borde)", detectComeback(["2026-12-02", T], T), { restDays: 7 });
eq("6 días de descanso = no es regreso", detectComeback(["2026-12-03", T], T), null);
eq("si hoy no entrenó no hay regreso", detectComeback(["2026-11-01"], T), null);
eq("primer entreno de la vida no es regreso", detectComeback([T], T), null);
eq("usa el entrenamiento anterior MÁS RECIENTE", detectComeback(["2026-10-01", "2026-12-09", T], T), null);
eq("ignora días futuros", detectComeback(["2026-11-20", "2026-12-20", T], T), { restDays: 19 });
eq("acepta Set", detectComeback(new Set(["2026-11-25", T]), T), { restDays: 14 });

// ---------------- modo fantasma ----------------
const today = "2026-12-20";
const win = (k: number, i: number) => shiftDay(today, -6 - 7 * k + i);   // día i de la ventana de hace k semanas
const mkTrain = (weeksAgo: number[], perWindowDays: number) => weeksAgo.flatMap((k) => Array.from({ length: perWindowDays }, (_, i) => win(k, i)));
const setsFor = (weeksAgo: number[], perDay: number, perWindowDays: number) =>
  Object.fromEntries(weeksAgo.flatMap((k) => Array.from({ length: perWindowDays }, (_, i) => [win(k, i), perDay])));

const nuevo = compareGhost({ today, trainingDays: [today], setsByDay: { [today]: 5 } });
eq("sin historial de hace 2-4 semanas: tono 'nuevo'", [nuevo.hasHistory, nuevo.tone], [false, "new"]);

// antes: 3 días/ventana, 10 series/día. Ahora: 5 días, 12 series
const g1 = compareGhost({
  today,
  trainingDays: [...mkTrain([2, 3, 4], 3), ...mkTrain([0], 5)],
  setsByDay: { ...setsFor([2, 3, 4], 10, 3), ...setsFor([0], 12, 5) },
  volumeByDay: { ...setsFor([2, 3, 4], 3000, 3), ...setsFor([0], 3600, 5) }
});
eq("fantasma: superando (≥ 2 métricas arriba)", [g1.hasHistory, g1.tone, g1.ups >= 2], [true, "up", true]);
const dias = g1.metrics.find((m) => m.id === "days")!;
eq("días: 5 ahora vs 3 antes = +67 %", [dias.now, dias.ghost, dias.deltaPct, dias.state], [5, 3, 67, "up"]);
eq("series: 60 vs 30 = +100 %", [g1.metrics.find((m) => m.id === "sets")!.now, g1.metrics.find((m) => m.id === "sets")!.ghost], [60, 30]);
eq("el mejor frente es el de mayor mejora", g1.best?.id === "sets" || g1.best?.id === "volume" || g1.best?.id === "minutes", true);

// ahora menos que antes: semana de recarga, tono amable
const g2 = compareGhost({
  today,
  trainingDays: [...mkTrain([2, 3, 4], 5), ...mkTrain([0], 1)],
  setsByDay: { ...setsFor([2, 3, 4], 12, 5), ...setsFor([0], 4, 1) },
  volumeByDay: { ...setsFor([2, 3, 4], 3600, 5), ...setsFor([0], 1000, 1) }
});
eq("fantasma: semana de recarga (todo abajo)", [g2.tone, g2.ups, g2.metrics.every((m) => m.state === "down")], ["recharge", 0, true]);
eq("el mensaje de recarga recuerda que el rango no baja", g2.headline.includes("rango no baja"), true);
eq("nunca usa lenguaje punitivo", /(fallaste|perdiste|mal|castigo)/i.test(g2.headline), false);

// parejo
const g3 = compareGhost({ today, trainingDays: [...mkTrain([2, 3, 4], 4), ...mkTrain([0], 4)], setsByDay: { ...setsFor([2, 3, 4], 10, 4), ...setsFor([0], 10, 4) } });
eq("fantasma: a la par (±5 %)", [g3.tone, g3.metrics.find((m) => m.id === "sets")!.state], ["even", "same"]);
eq("borde: +5 % exacto cuenta como mejora", compareGhost({ today, trainingDays: [], setsByDay: { ...setsFor([2, 3, 4], 20, 1), ...setsFor([0], 21, 1) } }).metrics.find((m) => m.id === "sets")!.state, "up");
eq("borde: +4 % es parejo", compareGhost({ today, trainingDays: [], setsByDay: { ...setsFor([2, 3, 4], 100, 1), ...setsFor([0], 104, 1) } }).metrics.find((m) => m.id === "sets")!.state, "same");
eq("fantasma en cero y ahora > 0 = mejora sin porcentaje", (() => { const m = compareGhost({ today, trainingDays: [win(3, 0)], setsByDay: { [win(0, 0)]: 5 } }).metrics.find((x) => x.id === "sets")!; return [m.ghost, m.deltaPct, m.state]; })(), [0, null, "up"]);
eq("4 métricas siempre", g1.metrics.map((m) => m.id), ["days", "sets", "volume", "minutes"]);
eq("sin datos de nada no rompe", compareGhost({ today }).metrics.length, 4);
eq("minutos libres cuentan", compareGhost({ today, minutesByDay: { [win(0, 0)]: 30, [win(2, 0)]: 10 } }).metrics.find((m) => m.id === "minutes")!.now, 30);

// ventanas: hace 1 semana NO entra en el fantasma (es 2-4 semanas)
const g4 = compareGhost({ today, trainingDays: mkTrain([1], 7), setsByDay: setsFor([1], 50, 7) });
eq("hace 1 semana no cuenta como fantasma", [g4.hasHistory, g4.metrics.find((m) => m.id === "sets")!.ghost], [false, 0]);
const g5 = compareGhost({ today, trainingDays: mkTrain([5], 7), setsByDay: setsFor([5], 50, 7) });
eq("hace 5 semanas tampoco", g5.hasHistory, false);

console.log(`\n${pass} pruebas OK, ${fail} fallaron`);
if (fail > 0) process.exit(1);
