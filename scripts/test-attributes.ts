/**
 * Pruebas de atributos RPG y misión del día ("modo día ocupado").
 * Ejecutar: node --experimental-strip-types --no-warnings scripts/test-attributes.ts
 */
import {
  ATTRS, computeAttributePoints, attrLevel, pointsForLevel, maxAttrs, stepsPoints, ZERO_ATTRS, STEPS_PTS_DAILY_CAP
} from "../src/modules/avatar/attributes.ts";
import {
  BUSY_TIERS, busyProgress, claimableTiers, activeMinutes, busyKey, isBusyKey, shiftDay, pruneBusyKeys,
  QUICK_MISSIONS, quickMissionMinutes, MINUTES_PER_SET
} from "../src/modules/avatar/dailyMission.ts";

let pass = 0, fail = 0;
function eq(label: string, got: unknown, want: unknown) {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else { fail++; console.log(`FALLA: ${label}\n   obtenido: ${JSON.stringify(got)}\n   esperado: ${JSON.stringify(want)}`); }
}

// ---------------- atributos ----------------
eq("3 atributos", ATTRS.map((a) => a.id), ["fuerza", "resistencia", "disciplina"]);
const base = { totalSets: 0, totalVolume: 0, steps: {}, trainingDays: 0, bestStreak: 0, perfectWeeks: 0, challengesDone: 0 };
eq("todo en cero", computeAttributePoints(base), ZERO_ATTRS);
eq("fuerza: 2/serie + 1/500 kg", computeAttributePoints({ ...base, totalSets: 100, totalVolume: 25000 }).fuerza, 250);
eq("fuerza incluye libres marcadas como fuerza", computeAttributePoints({ ...base, free: { fuerza: 40, resistencia: 0, movilidad: 0 } }).fuerza, 40);
eq("resistencia: 2 por cada 1.000 pasos", computeAttributePoints({ ...base, steps: { a: 8000, b: 12500 } }).resistencia, 16 + 24);
eq("resistencia: pasos < 1.000 no suman", stepsPoints({ a: 999 }), 0);
eq("resistencia: tope diario", stepsPoints({ a: 80000 }), STEPS_PTS_DAILY_CAP);
eq("resistencia: cardio libre", computeAttributePoints({ ...base, free: { fuerza: 0, resistencia: 90, movilidad: 0 } }).resistencia, 90);
eq("disciplina: días, racha, retos, semanas perfectas y movilidad",
  computeAttributePoints({ ...base, trainingDays: 10, bestStreak: 4, challengesDone: 3, perfectWeeks: 1, free: { fuerza: 0, resistencia: 0, movilidad: 15 } }).disciplina,
  200 + 20 + 30 + 60 + 15);
eq("valores basura no rompen (NaN/negativos/undefined)",
  computeAttributePoints({ ...base, totalSets: NaN, totalVolume: -5, steps: { a: NaN, b: -3000 } as any, trainingDays: undefined as any }), ZERO_ATTRS);
eq("steps indefinido no rompe", stepsPoints(undefined as any), 0);

// curva de niveles 40·n·(n-1)
eq("umbrales de nivel", [1, 2, 3, 5, 10, 20].map(pointsForLevel), [0, 80, 240, 800, 3600, 15200]);
eq("nivel 1 con 0 puntos", [attrLevel(0).level, attrLevel(0).toNext, attrLevel(0).pct], [1, 80, 0]);
eq("79 puntos sigue en nivel 1", attrLevel(79).level, 1);
eq("80 puntos = nivel 2 (borde exacto)", [attrLevel(80).level, attrLevel(80).into], [2, 0]);
eq("239 → nivel 2 / 240 → nivel 3", [attrLevel(239).level, attrLevel(240).level], [2, 3]);
eq("progreso dentro del nivel", Math.round(attrLevel(160).pct * 100), 50); // nivel 2: 80..240
eq("puntos enormes no rompen la curva", attrLevel(10_000_000).level >= 400 && Number.isFinite(attrLevel(1e12).level), true);
eq("negativo/NaN = nivel 1", [attrLevel(-10).level, attrLevel(NaN).level], [1, 1]);
let monotonic = true, prev = 1;
for (let p = 0; p <= 60000; p += 37) { const l = attrLevel(p).level; if (l < prev) monotonic = false; prev = l; }
eq("el nivel nunca decrece al aumentar los puntos", monotonic, true);
eq("consistencia: el nivel cumple su umbral", [137, 5000, 29999].every((p) => { const l = attrLevel(p).level; return pointsForLevel(l) <= p && p < pointsForLevel(l + 1); }), true);
eq("maxAttrs: nunca baja", maxAttrs({ fuerza: 500, resistencia: 10, disciplina: 0 }, { fuerza: 100, resistencia: 90, disciplina: 5 }), { fuerza: 500, resistencia: 90, disciplina: 5 });
eq("maxAttrs con undefined", maxAttrs(undefined, { fuerza: 3 }), { fuerza: 3, resistencia: 0, disciplina: 0 });

// ---------------- misión del día ----------------
eq("3 niveles ordenados", BUSY_TIERS.map((t) => [t.id, t.minutes, t.xp]), [["chispa", 10, 5], ["normal", 30, 10], ["overdrive", 60, 20]]);
eq("minutos = series × 2,5 + libres", activeMinutes(4, 15), 25);
eq("minutos con undefined", activeMinutes(undefined, undefined), 0);
const p0 = busyProgress(0);
eq("0 min: ningún nivel, siguiente = Chispa a 10 min", [p0.reached, p0.next?.id, p0.toNext, p0.xpToday], [-1, "chispa", 10, 0]);
eq("9,9 min aún no es Chispa", busyProgress(9.9).reached, -1);
eq("10 min = Chispa (borde exacto)", [busyProgress(10).reached, busyProgress(10).xpToday], [0, 5]);
const p25 = busyProgress(25);
eq("25 min: Chispa hecha, faltan 5 para Normal, 75% del tramo", [p25.reached, p25.next?.id, p25.toNext, Math.round(p25.pct * 100)], [0, "normal", 5, 75]);
eq("30 min = Normal, XP acumulado 15", [busyProgress(30).reached, busyProgress(30).xpToday], [1, 15]);
const p90 = busyProgress(90);
eq("90 min: todo completo", [p90.reached, p90.next, p90.toNext, p90.pct, p90.xpToday], [2, null, 0, 1, 35]);
eq("el progreso nunca es negativo ni > 1", [busyProgress(-5).pct, busyProgress(1e9).pct], [0, 1]);

const day = "2026-12-05";
eq("claves de misión", [busyKey(day, "chispa"), isBusyKey(busyKey(day, "normal")), isBusyKey(`${day}:train4`)], ["2026-12-05:busy_chispa", true, false]);
eq("se pueden cobrar los 3 niveles de golpe", claimableTiers(70, day, {}).map((c) => c.tier.id), ["chispa", "normal", "overdrive"]);
eq("nada que cobrar bajo 10 min", claimableTiers(9, day, {}), []);
eq("NO se cobra dos veces (idempotente)", claimableTiers(70, day, { [busyKey(day, "chispa")]: 5, [busyKey(day, "normal")]: 10 }).map((c) => c.tier.id), ["overdrive"]);
eq("otro día es independiente", claimableTiers(10, "2026-12-06", { [busyKey(day, "chispa")]: 5 }).length, 1);

eq("shiftDay básico", [shiftDay("2026-12-05", -1), shiftDay("2026-12-05", 1)], ["2026-12-04", "2026-12-06"]);
eq("shiftDay cruza mes y año", [shiftDay("2026-03-01", -1), shiftDay("2026-12-31", 1), shiftDay("2024-03-01", -1)], ["2026-02-28", "2027-01-01", "2024-02-29"]);
const pruned = pruneBusyKeys({
  "2026-11-01:busy_chispa": 5, "2026-11-30:busy_normal": 10, "2026-12-05:busy_chispa": 5,
  "2026-11-02:train4": 150, "2026-11-02:perfect": 200
}, day, 7);
eq("poda: quita misiones viejas y deja el resto", Object.keys(pruned).sort(),
  ["2026-11-02:perfect", "2026-11-02:train4", "2026-11-30:busy_normal", "2026-12-05:busy_chispa"]);
eq("poda no toca retos semanales ni semanas perfectas", pruned["2026-11-02:train4"], 150);

// misiones rápidas
eq("5 misiones rápidas", QUICK_MISSIONS.length, 5);
eq("TODAS alcanzan la Chispa (≥ 10 min)", QUICK_MISSIONS.every((q) => quickMissionMinutes(q) >= 10), true);
eq("ninguna se pasa de 15 min (son 'rápidas')", QUICK_MISSIONS.every((q) => quickMissionMinutes(q) <= 15), true);
eq("ids únicos", new Set(QUICK_MISSIONS.map((q) => q.id)).size, QUICK_MISSIONS.length);
eq("las de fuerza traen series y repeticiones", QUICK_MISSIONS.filter((q) => q.prefill.metric === "strength").every((q) => (q.prefill.sets ?? 0) > 0 && (q.prefill.reps ?? 0) > 0), true);
eq("2,5 min por serie", MINUTES_PER_SET, 2.5);

console.log(`\n${pass} pruebas OK, ${fail} fallaron`);
if (fail > 0) process.exit(1);
