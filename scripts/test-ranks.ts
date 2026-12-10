/**
 * Pruebas de la escalera de rangos y de la fusión de progreso.
 * Ejecutar: node --experimental-strip-types --no-warnings scripts/test-ranks.ts
 */
import {
  RANK_XP, RANK_COUNT, MAX_RANK_INDEX, RANK_NAMES, rankIndexForXp, rankInfo, rankName, mainOf, subOf,
  rankLook, rankLookForIndex, rankFrameId, mainFromFrameId, isMainUnlocked
} from "../src/modules/avatar/ranks.ts";
import { sanitizeAvatarForBackup, mergeAvatarProgress } from "../src/modules/avatar/progressMerge.ts";

let pass = 0, fail = 0;
function eq(label: string, got: unknown, want: unknown) {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else { fail++; console.log(`FALLA: ${label}\n   obtenido: ${JSON.stringify(got)}\n   esperado: ${JSON.stringify(want)}`); }
}

// ---------------- estructura de la escalera ----------------
eq("18 escalones", RANK_COUNT, 18);
eq("6 rangos × 3 subrangos", [RANK_NAMES.length, RANK_COUNT / RANK_NAMES.length], [6, 3]);
eq("empieza en 0 XP (nadie parte sin rango)", RANK_XP[0], 0);
eq("umbrales estrictamente crecientes", RANK_XP.every((v, i) => i === 0 || v > RANK_XP[i - 1]), true);
eq("nombres de los 18 escalones", [rankName(0), rankName(1), rankName(2), rankName(3), rankName(8), rankName(17)],
  ["Hierro III", "Hierro II", "Hierro I", "Bronce III", "Plata I", "Titán I"]);
eq("principal y sub (índice 5 = Bronce I)", [mainOf(0), subOf(0), mainOf(5), subOf(5), mainOf(4), subOf(4), mainOf(17), subOf(17)], [0, 3, 1, 1, 1, 2, 5, 1]);
// Los subrangos parten cada rango en tercios "visibles": el escalón siguiente nunca baja de tamaño de forma absurda
const spans = RANK_XP.slice(1).map((v, i) => v - RANK_XP[i]);
eq("los tramos entre escalones no decrecen entre rangos principales", spans.filter((_, i) => i % 3 === 2).every((s, i, a) => i === 0 || s >= a[i - 1] * 0.9), true);

// ---------------- rankIndexForXp / rankInfo ----------------
eq("0 XP = Hierro III", rankIndexForXp(0), 0);
eq("249 XP sigue en Hierro III", rankIndexForXp(249), 0);
eq("250 XP = Hierro II (borde exacto)", rankIndexForXp(250), 1);
eq("1.399 XP = Bronce III", rankIndexForXp(1399), 3);
eq("1.400 XP = Bronce II", rankIndexForXp(1400), 4);
eq("49.999 = Titán II", rankIndexForXp(49999), 16);
eq("50.000 = Titán I (máximo)", rankIndexForXp(50000), 17);
eq("XP enorme no se sale de la escala", rankIndexForXp(10_000_000), MAX_RANK_INDEX);
eq("XP negativa / NaN / Infinity = Hierro III", [rankIndexForXp(-50), rankIndexForXp(NaN), rankIndexForXp(-Infinity)], [0, 0, 0]);
const ri = rankInfo(2100);
eq("rankInfo Bronce I → Plata III", [ri.name, ri.nextName, ri.toNext, Math.round(ri.pct * 100)], ["Bronce I", "Plata III", 700, 13]); // (2100-2000)/(2800-2000)
const rm = rankInfo(99999);
eq("rankInfo máximo", [rm.name, rm.isMax, rm.nextName, rm.toNext, rm.pct], ["Titán I", true, null, null, 1]);
eq("progreso al inicio del escalón = 0%", rankInfo(2800).pct, 0);
// NUNCA BAJAR: con floorIndex (rango más alto ya alcanzado) no se muestra uno menor
const floor = rankInfo(100, 9); // XP bajó a 100 pero ya fue Oro III
eq("floorIndex impide retroceder", [floor.index, floor.name], [9, "Oro III"]);
eq("progreso nunca negativo con XP menor al escalón", rankInfo(100, 9).pct, 0);
eq("floorIndex fuera de rango se acota", [rankInfo(0, 999).index, rankInfo(0, -5).index], [MAX_RANK_INDEX, 0]);

// ---------------- marcos ----------------
const look = rankLookForIndex(7); // Plata II
eq("marco del escalón", [look.id, look.label, look.sub], ["rank_plata", "Plata II", 2]);
eq("marco limpio (selector) sin insignia", rankLook(2).sub, undefined);
eq("platino y titán son animados con gema", [rankLook(4).animated, rankLook(4).gem, rankLook(5).animated, rankLook(5).gem], [true, true, true, true]);
eq("hierro..oro sin gema", [0, 1, 2, 3].every((m) => rankLook(m).gem === false), true);
eq("ids de marco únicos", new Set(RANK_NAMES.map((_, m) => rankFrameId(m))).size, 6);
eq("id → rango principal", [mainFromFrameId("rank_oro"), mainFromFrameId("rank_titan"), mainFromFrameId("gold"), mainFromFrameId("ev_navidad")], [3, 5, -1, -1]);
eq("desbloqueo de marcos por rango más alto", [isMainUnlocked(0, 0), isMainUnlocked(1, 2), isMainUnlocked(1, 3), isMainUnlocked(5, 14), isMainUnlocked(5, 15), isMainUnlocked(5, 17)], [true, false, true, false, true, true]);
eq("todos los marcos tienen ≥ 2 anillos", RANK_NAMES.every((_, m) => rankLook(m).rings.length >= 2), true);

// ---------------- calibración con la economía real de XP ----------------
const weeklyXp = (days: number, sets: number, volKg: number, challenges: number, avg: number, perfectEvery: number) =>
  days * (50 + 2 * sets + Math.floor(volKg / 500)) + challenges * avg + (perfectEvery ? 200 / perfectEvery : 0);
const light = weeklyXp(2, 12, 4000, 1, 110, 0);
const regular = weeklyXp(4, 20, 8000, 2.5, 115, 4);
const heavy = weeklyXp(6, 25, 12000, 4, 115, 1);
const weeksTo = (idx: number, perWeek: number) => RANK_XP[idx] / perWeek;
eq("usuario regular: primer ascenso en menos de 1 semana", weeksTo(1, regular) < 1, true);
eq("usuario regular: Bronce en ≤ 2 semanas", weeksTo(3, regular) <= 2, true);
eq("usuario regular: Plata entre 3 y 8 semanas", weeksTo(6, regular) >= 3 && weeksTo(6, regular) <= 8, true);
eq("usuario regular: Oro entre 1.5 y 4 meses", weeksTo(9, regular) / 4.345 >= 1.5 && weeksTo(9, regular) / 4.345 <= 4, true);
eq("usuario regular: Platino (prestigio) tarda ≥ 4 meses", weeksTo(12, regular) / 4.345 >= 4, true);
eq("usuario regular: Titán III tarda ≥ 8 meses", weeksTo(15, regular) / 4.345 >= 8, true);
eq("usuario intenso: Titán III no antes de 4 meses", weeksTo(15, heavy) / 4.345 >= 4, true);
eq("usuario ligero: ve un ascenso al mes como mínimo al inicio", weeksTo(2, light) <= 4, true);

// ---------------- respaldo / fusión ----------------
const local = JSON.stringify({
  photoUri: "file:///local.jpg", tenureDays: 12, selectedFrame: "rank_plata", eventFrames: ["ev_nuevo"], titleIds: ["recluta", "constante"],
  selectedTitle: "constante", celebratedDays: 30, xp: 3000, bonusXp: 270, claimed: { "2026-11-30:train4": 150, "2026-11-30:sets60": 120 },
  celebratedLevel: 8, xpPeak: 3000, rankPeak: 6, celebratedRank: 6
});
const remote = JSON.stringify({
  photoUri: "file:///viejo-telefono.jpg", tenureDays: 40, selectedFrame: "auto", eventFrames: ["ev_navidad"], titleIds: ["recluta", "veterano"],
  selectedTitle: "auto", celebratedDays: 45, xp: 6000, bonusXp: 400, claimed: { "2026-11-30:train4": 150, "2026-11-23:perfect": 200, "2026-11-23:log5": 100 },
  celebratedLevel: 11, xpPeak: 6000, rankPeak: 9, celebratedRank: 9
});
const sanitized = JSON.parse(sanitizeAvatarForBackup(remote));
eq("respaldo quita la foto local", sanitized.photoUri, null);
eq("respaldo conserva el progreso", [sanitized.xpPeak, sanitized.rankPeak, sanitized.eventFrames], [6000, 9, ["ev_navidad"]]);
eq("respaldo de JSON inválido se devuelve igual", sanitizeAvatarForBackup("{roto"), "{roto");
const m = JSON.parse(mergeAvatarProgress(local, remote));
eq("fusión: máximos de XP y rango", [m.xpPeak, m.xp, m.rankPeak, m.celebratedRank], [6000, 6000, 9, 9]);
eq("fusión: unión de marcos y títulos", [m.eventFrames.sort(), m.titleIds.sort()], [["ev_navidad", "ev_nuevo"], ["constante", "recluta", "veterano"]]);
eq("fusión: retos cobrados = unión (sin duplicar el cobro)", Object.keys(m.claimed).sort(), ["2026-11-23:log5", "2026-11-23:perfect", "2026-11-30:sets60", "2026-11-30:train4"]);
eq("fusión: bono ≥ suma de lo cobrado", m.bonusXp >= 150 + 120 + 200 + 100, true);
eq("fusión: lo visual local manda (foto y marco)", [m.photoUri, m.selectedFrame, m.selectedTitle], ["file:///local.jpg", "rank_plata", "constante"]);
eq("fusión: nada retrocede", [m.celebratedDays, m.celebratedLevel], [45, 11]);
const fresh = JSON.parse(mergeAvatarProgress(null, remote));
eq("teléfono nuevo: toma el respaldo SIN foto vieja", [fresh.xpPeak, fresh.rankPeak, fresh.photoUri], [6000, 9, null]);
eq("respaldo inválido: se conserva lo local", mergeAvatarProgress(local, "{roto"), local);
// compatibilidad: guardado viejo (sin campos de rango) también fusiona sin romper
const legacy = JSON.stringify({ photoUri: null, tenureDays: 3, selectedFrame: "auto", xp: 900, bonusXp: 0, claimed: {}, celebratedLevel: 4 });
const ml = JSON.parse(mergeAvatarProgress(legacy, remote));
eq("compat: guardado antiguo + respaldo nuevo", [ml.xpPeak, ml.rankPeak, ml.celebratedRank], [6000, 9, 9]);

// ---------------- atributos en la fusión ----------------
const la = JSON.stringify({ xp: 10, attrPoints: { fuerza: 500, resistencia: 10, disciplina: 0 } });
const ra = JSON.stringify({ xp: 10, attrPoints: { fuerza: 100, resistencia: 90, disciplina: 50 } });
eq("fusión de atributos: máximo por atributo", JSON.parse(mergeAvatarProgress(la, ra)).attrPoints, { fuerza: 500, resistencia: 90, disciplina: 50 });
eq("fusión: respaldo antiguo sin atributos no los borra", JSON.parse(mergeAvatarProgress(la, JSON.stringify({ xp: 5 }))).attrPoints, { fuerza: 500, resistencia: 10, disciplina: 0 });
eq("fusión: local antiguo sin atributos toma los del respaldo", JSON.parse(mergeAvatarProgress(JSON.stringify({ xp: 5 }), ra)).attrPoints, { fuerza: 100, resistencia: 90, disciplina: 50 });

// ---------------- temporadas y privacidad en la fusión (fase 4) ----------------
const sumA = (days: number) => ({ index: 10, number: 11, daysTrained: days, completed: days >= 12 });
const lt = JSON.stringify({ xp: 1, seasonCursor: 10, seasonLog: { "10": sumA(8), "9": sumA(3) }, share: { name: false } });
const rt = JSON.stringify({ xp: 1, seasonCursor: 12, seasonLog: { "10": sumA(12), "11": sumA(5) }, share: { name: true, rank: false } });
const mt = JSON.parse(mergeAvatarProgress(lt, rt));
eq("fusión de temporadas: unión de índices", Object.keys(mt.seasonLog).sort(), ["10", "11", "9"]);
eq("fusión de temporadas: gana el resumen con más días", mt.seasonLog["10"].daysTrained, 12);
eq("fusión de temporadas: cursor máximo", mt.seasonCursor, 12);
eq("fusión de privacidad: manda lo local", mt.share, { name: false });
eq("fusión: respaldo sin temporadas no borra las locales", Object.keys(JSON.parse(mergeAvatarProgress(lt, JSON.stringify({ xp: 1 }))).seasonLog).sort(), ["10", "9"]);
eq("fusión: teléfono nuevo toma las temporadas del respaldo", Object.keys(JSON.parse(mergeAvatarProgress(null, rt)).seasonLog).sort(), ["10", "11"]);
eq("fusión: seasonLog corrupto no rompe", JSON.parse(mergeAvatarProgress(JSON.stringify({ xp: 1, seasonLog: "x" }), rt)).seasonLog["11"].daysTrained, 5);

console.log(`\n${pass} pruebas OK, ${fail} fallaron`);
if (fail > 0) process.exit(1);
