/**
 * Pruebas de la lógica pura de ejercicios libres.
 * Ejecutar: node --experimental-strip-types scripts/test-free-exercise.ts
 */
import { parseFreeText } from "../src/modules/freeExercise/parseFreeText.ts";
import {
  FREE_RULES, entryXp, previewXp, summarizeFree, effortFromRpe, minutesEquivalent
} from "../src/modules/freeExercise/freeXp.ts";

let pass = 0, fail = 0;
function eq(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) pass++; else { fail++; console.log(`FALLA: ${label}\n   obtenido: ${JSON.stringify(got)}\n   esperado: ${JSON.stringify(want)}`); }
}

// ---------------- parser ----------------
const p1 = parseFreeText("4 series de 12 reps con 30 kg en press libre");
eq("p1", [p1.metric, p1.sets, p1.reps, p1.weightKg, p1.name, p1.attribute], ["strength", 4, 12, 30, "Press libre", "fuerza"]);

const p2 = parseFreeText("30 min de bici estacionaria");
eq("p2", [p2.metric, p2.minutes, p2.name, p2.attribute], ["duration", 30, "Bici estacionaria", "resistencia"]);

const p3 = parseFreeText("corrí 5 km en 28 minutos");
eq("p3", [p3.metric, p3.distanceKm, p3.minutes, p3.name], ["distance", 5, 28, "Correr"]);

const p4 = parseFreeText("5 rondas de boxeo intenso");
eq("p4", [p4.metric, p4.rounds, p4.effort, p4.name], ["rounds", 5, "intenso", "Boxeo"]);

const p5 = parseFreeText("3x10 sentadillas con 60kg");
eq("p5", [p5.metric, p5.sets, p5.reps, p5.weightKg, p5.name], ["strength", 3, 10, 60, "Sentadillas"]);

const p6 = parseFreeText("1h30 de yoga suave");
eq("p6", [p6.metric, p6.minutes, p6.effort, p6.name, p6.attribute], ["duration", 90, "suave", "Yoga", "movilidad"]);

const p7 = parseFreeText("una hora y media de natación");
eq("p7", [p7.minutes, p7.name], [90, "Natación"]);

const p8 = parseFreeText("media hora de caminata");
eq("p8", [p8.minutes, p8.name], [30, "Caminata"]);

const p9 = parseFreeText("20 flexiones");
eq("p9", [p9.metric, p9.sets, p9.reps, p9.name], ["strength", 1, 20, "Flexiones"]);

const p10 = parseFreeText("2,5 km trotando rpe 8");
eq("p10", [p10.metric, p10.distanceKm, p10.rpe, p10.effort], ["distance", 2.5, 8, "intenso"]);

const p11 = parseFreeText("press de banca 4 series de 8 con 100 libras");
eq("p11", [p11.sets, p11.reps, p11.weightKg, p11.name], [4, 8, 45.4, "Press de banca"]);

const p12 = parseFreeText("45' de spinning moderado");
eq("p12", [p12.minutes, p12.effort, p12.name], [45, "moderado", "Spinning"]);

const p13 = parseFreeText("400 metros nadando");
eq("p13", [p13.metric, p13.distanceKm, p13.name], ["distance", 0.4, "Nadando"]);

const p14 = parseFreeText("hola");
eq("p14 sin datos", [p14.metric, p14.found, p14.name], [null, 0, "Hola"]);

const p15 = parseFreeText("");
eq("p15 vacío", [p15.metric, p15.found, p15.name], [null, 0, ""]);

const p16 = parseFreeText("  jalones   al pecho  3 series 12 reps ");
eq("p16", [p16.metric, p16.sets, p16.reps, p16.name], ["strength", 3, 12, "Jalones al pecho"]);

const p17 = parseFreeText("2 horas de fútbol");
eq("p17 acento", [p17.minutes, p17.name], [120, "Fútbol"]);

const p18 = parseFreeText("10 rounds de saco con 3 minutos");
eq("p18", [p18.metric, p18.rounds, p18.minutes], ["rounds", 10, 3]);

// ---------------- XP ----------------
eq("rpe→esfuerzo", [effortFromRpe(3), effortFromRpe(6), effortFromRpe(9)], ["suave", "moderado", "intenso"]);
eq("30 min moderado = 30 XP", entryXp({ metric: "duration", minutes: 30, effort: "moderado" }), 30);
eq("30 min intenso = 42 XP", entryXp({ metric: "duration", minutes: 30, effort: "intenso" }), 42);
eq("30 min suave = 21 XP", entryXp({ metric: "duration", minutes: 30, effort: "suave" }), 21);
eq("rpe manda sobre esfuerzo", entryXp({ metric: "duration", minutes: 30, effort: "suave", rpe: 9 }), 42);
eq("tope por registro 180 min", entryXp({ metric: "duration", minutes: 600, effort: "moderado" }), 180);
eq("distancia sin tiempo = 7 min/km", minutesEquivalent({ metric: "distance", distanceKm: 5, effort: "moderado" }), 35);
eq("distancia con tiempo: manda el tiempo", minutesEquivalent({ metric: "distance", distanceKm: 5, minutes: 28, effort: "moderado" }), 28);
eq("3 rondas = 9 min", minutesEquivalent({ metric: "rounds", rounds: 3, effort: "moderado" }), 9);
eq("fuerza no suma XP libre", entryXp({ metric: "strength", sets: 4, reps: 12, weightKg: 30, effort: "moderado" }), 0);
eq("vista previa fuerza", previewXp({ metric: "strength", sets: 4, reps: 12, weightKg: 30, effort: "moderado" }).xp, 11);
eq("datos inválidos = 0", entryXp({ metric: "duration", minutes: -5, effort: "moderado" }), 0);
eq("NaN = 0", entryXp({ metric: "duration", minutes: NaN, effort: "moderado" }), 0);

const sum = summarizeFree([
  { day: "2026-12-01", metric: "duration", minutes: 100, effort: "intenso" },    // 140
  { day: "2026-12-01", metric: "duration", minutes: 60, effort: "moderado" },    // 60 → total 200, tope 150
  { day: "2026-12-02", metric: "duration", minutes: 8, effort: "moderado" },     // 8 XP, < 10 min: no cuenta día
  { day: "2026-12-03", metric: "duration", minutes: 12, effort: "moderado" },    // 12 XP, cuenta día
  { day: "2026-12-04", metric: "strength", sets: 3, reps: 10, weightKg: 50, effort: "moderado" } // ignorado aquí
]);
eq("tope diario", sum.xpByDay["2026-12-01"], FREE_RULES.dailyXpCap);
eq("total", sum.xpTotal, 150 + 8 + 12);
eq("días", [...sum.days].sort(), ["2026-12-01", "2026-12-03"]);
eq("fuerza no genera día libre", sum.days.has("2026-12-04"), false);
eq("vacío", summarizeFree([]).xpTotal, 0);

// ---------------- reparto por atributo (fase 3) ----------------
const byAttr = summarizeFree([
  { day: "2026-12-01", metric: "duration", minutes: 100, effort: "intenso", attribute: "fuerza" },     // 140 XP
  { day: "2026-12-01", metric: "duration", minutes: 60, effort: "moderado", attribute: "movilidad" },  //  60 XP → 200 → tope 150 (×0,75)
  { day: "2026-12-02", metric: "duration", minutes: 30, effort: "moderado" },                          //  30 XP sin atributo → resistencia
  { day: "2026-12-02", metric: "strength", sets: 3, reps: 10, weightKg: 40, effort: "moderado", attribute: "fuerza" }
]);
eq("atributos: tope diario repartido proporcionalmente", [byAttr.xpByAttr.fuerza, byAttr.xpByAttr.movilidad], [105, 45]);
eq("atributos: sin atributo = resistencia", byAttr.xpByAttr.resistencia, 30);
eq("atributos: la suma coincide con el XP libre total", byAttr.xpByAttr.fuerza + byAttr.xpByAttr.movilidad + byAttr.xpByAttr.resistencia, byAttr.xpTotal);
eq("atributos: vacío", summarizeFree([]).xpByAttr, { fuerza: 0, resistencia: 0, movilidad: 0 });

console.log(`\n${pass} pruebas OK, ${fail} fallaron`);
if (fail > 0) process.exit(1);
