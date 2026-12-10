// Prueba de punta a punta del progreso del perfil: código REAL (avatarStore, ranks, respaldo) con
// zustand / AsyncStorage / SQLite / Supabase simulados.
// Uso (raíz del repo, Node >= 22.5 por `node:sqlite`):  node --no-warnings scripts/e2e-avatar.js .
const fs = require("fs"), path = require("path");
let ts; try { ts = require("typescript"); } catch { ts = require(require("child_process").execSync("npm root -g").toString().trim() + "/typescript"); }
const { DatabaseSync } = require("node:sqlite");
process.chdir(process.argv[2] || ".");

// ---------- BD real (esquema de la app) ----------
const raw = new DatabaseSync(":memory:");
for (const f of ["schema.sql", "schema_phase3.sql", "schema_phase4.sql"]) raw.exec(fs.readFileSync("src/modules/persistence/" + f, "utf8"));
const db = {
  getAllAsync: async (s, a = []) => raw.prepare(s).all(...a), runAsync: async (s, a = []) => raw.prepare(s).run(...a),
  execAsync: async (s) => raw.exec(s),
  withTransactionAsync: async (fn) => { raw.exec("BEGIN"); try { await fn(); raw.exec("COMMIT"); } catch (e) { raw.exec("ROLLBACK"); throw e; } }
};
const dbAdapter = { openDatabase: async () => db, queryAsync: (d, s, a) => d.getAllAsync(s, a), execAsync: (d, s, a) => d.runAsync(s, a).then(() => undefined) };

// ---------- simulaciones ----------
function create(init) {
  if (init === undefined) return create; // forma curried create()(init)
  let state; const set = (p) => { state = { ...state, ...(typeof p === "function" ? p(state) : p) }; }; const get = () => state;
  state = init(set, get);
  const hook = (sel) => (sel ? sel(state) : state); hook.getState = get; hook.setState = set; return hook;
}
const mem = new Map();
const asyncStorage = {
  getItem: async (k) => (mem.has(k) ? mem.get(k) : null), setItem: async (k, v) => { mem.set(k, v); },
  multiSet: async (pairs) => { for (const [k, v] of pairs) mem.set(k, v); }, removeItem: async (k) => { mem.delete(k); },
  multiGet: async (ks) => ks.map((k) => [k, mem.has(k) ? mem.get(k) : null])
};
const fsMock = { getInfoAsync: async (uri) => ({ exists: String(uri).includes("existe") }), documentDirectory: "file:///doc/", copyAsync: async () => {}, deleteAsync: async () => {} };
let remoteState = null;
const fakeSupabase = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: remoteState ? { state: remoteState } : null, error: null }) }) }) }) };

const proxy = (n) => new Proxy(function () {}, { get: (t, p) => p === "__esModule" ? false : p === "then" ? undefined : typeof p === "symbol" ? undefined : proxy(n + "." + String(p)), apply: () => proxy(n + "()"), construct: () => proxy("new " + n) });
const EXT = {
  zustand: { create, __esModule: true },
  "@react-native-async-storage/async-storage": { default: asyncStorage, __esModule: true },
  "expo-file-system": fsMock
};
const cache = new Map();
const ASSET = /\.(png|jpe?g|gif|webp|mp4|otf|ttf|sql|mp3|wav|svg)$/i;
const resolveFile = (b) => { for (const e of ["", ".ts", ".tsx", ".js", "/index.ts", "/index.tsx"]) { try { if (fs.statSync(b + e).isFile()) return b + e; } catch {} } return null; };
function load(file) {
  file = path.resolve(file);
  if (/persistence[\\/]db\.ts$/.test(file)) return dbAdapter;
  if (/cloud[\\/]supabaseClient\.ts$/.test(file)) return { getSupabase: async () => fakeSupabase, isCloudConfigured: () => true };
  if (/cloud[\\/]deviceIdentity\.ts$/.test(file)) return new Proxy({ getCachedDeviceId: () => "dev-test", getDeviceId: async () => "dev-test" }, { get: (t, p) => (p in t ? t[p] : proxy("deviceIdentity." + String(p))) });
  if (cache.has(file)) return cache.get(file).exports;
  const mod = { exports: {} }; cache.set(file, mod);
  const js = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, esModuleInterop: true }, fileName: file }).outputText;
  const req = (id) => {
    if (ASSET.test(id)) return 1;
    let t = null;
    if (id.startsWith("@/")) t = resolveFile(path.resolve("src", id.slice(2))); else if (id.startsWith(".")) t = resolveFile(path.resolve(path.dirname(file), id));
    if (t) return load(t);
    if (id.startsWith("@/") || id.startsWith(".")) throw new Error("no se encuentra " + id + " desde " + file);
    return EXT[id] ?? (EXT[id] = proxy(id));
  };
  new Function("exports", "require", "module", "__filename", "__dirname", "console", "process", "__DEV__", js)(mod.exports, req, mod, file, path.dirname(file), console, { env: {} }, false);
  return mod.exports;
}

let pass = 0, fail = 0;
const ok = (label, cond, extra) => { if (cond) pass++; else { fail++; console.log("FALLA:", label, extra !== undefined ? JSON.stringify(extra) : ""); } };
const tick = () => new Promise((r) => setTimeout(r, 15));
const KEY = "aio_avatar_v1";

(async () => {
  const { useAvatarStore: S, resolveActiveFrame, useAttributes, useSeasonsDone, countCompletedSeasons } = load("src/modules/avatar/avatarStore.ts");
  const AT = load("src/modules/avatar/attributes.ts");
  const P = load("src/modules/avatar/progression.ts");
  const SO = load("src/modules/avatar/shareOptions.ts");
  const R = load("src/modules/avatar/ranks.ts");
  const snapMod = load("src/modules/stats/snapshot.ts");
  const { derivedXp } = load("src/modules/avatar/xp.ts");
  const { EVENT_FRAMES } = load("src/modules/avatar/events.ts");
  const backup = load("src/modules/cloud/stateBackup.ts");
  const today = "2026-12-05";
  const mkDays = (n) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, 5, 1 + i)).toISOString().slice(0, 10));
  const snap = (days, sets, vol, best) => {
    const s = snapMod.buildSnapshot([], {}, {}, {}, null, today);
    s.trainingDays = new Set(mkDays(days)); s.totalSets = sets; s.totalVolume = vol; s.streak = { current: 0, best };
    return s;
  };

  // ===== 1) Usuario existente con guardado ANTIGUO (sin campos de rango) =====
  mem.set(KEY, JSON.stringify({ photoUri: "file:///doc/existe.jpg", tenureDays: 5, selectedFrame: "auto", selectedTitle: "auto", eventFrames: [], titleIds: [], celebratedDays: 0, xp: 2500, bonusXp: 0, claimed: {}, celebratedLevel: 3 }));
  await S.getState().load();
  let st = S.getState();
  ok("1 migra: xpPeak = XP previa", st.xpPeak === 2500, st.xpPeak);
  ok("1 migra: rankPeak derivado de la XP (Bronce I = 5)", st.rankPeak === 5, st.rankPeak);
  ok("1 migra: celebratedRank = -1 (aún sin celebrar)", st.celebratedRank === -1);
  ok("1 conserva la foto si el archivo existe", st.photoUri === "file:///doc/existe.jpg");
  ok("1 antes de sincronizar ya muestra el rango correcto (sin parpadeo)", resolveActiveFrame("auto", 5, [], st.rankPeak).label === "Bronce I");

  // ===== 2) Primera sincronización: NO celebra =====
  const s1 = snap(40, 300, 60000, 10);   // XP derivada = 2000 + 600 + 120 + 50 = 2770
  ok("2 XP derivada de prueba = 2770", derivedXp(s1) === 2770, derivedXp(s1));
  S.getState().syncFromStats(s1, today, false);
  st = S.getState();
  ok("2 sin celebración de rango la primera vez", !st.queue.some((e) => e.type === "rank"), st.queue);
  ok("2 rango = Bronce I (5)", st.rankPeak === 5 && st.celebratedRank === 5, [st.rankPeak, st.celebratedRank]);
  ok("2 xpPeak actualizado", st.xpPeak === Math.max(2770 + st.bonusXp, 2500));

  // ===== 3) Sube de rango: celebra UNA vez =====
  const s2 = snap(44, 330, 66000, 12);   // 2200+660+132+60 = 3052 → Plata III (≥2800)
  S.getState().syncFromStats(s2, today, false);
  st = S.getState();
  const rankEv = st.queue.filter((e) => e.type === "rank");
  ok("3 encola exactamente una celebración de rango", rankEv.length === 1 && rankEv[0].index === 6, st.queue);
  S.getState().syncFromStats(s2, today, false);
  ok("3 sincronizar de nuevo NO duplica la celebración", S.getState().queue.filter((e) => e.type === "rank").length === 1);
  for (let i = 0; i < 10 && S.getState().queue.length; i++) S.getState().dismissCelebration();
  st = S.getState();
  ok("3 al cerrar la celebración queda registrada", st.celebratedRank === 6 && st.queue.length === 0, [st.celebratedRank, st.queue.length]);
  S.getState().syncFromStats(s2, today, false);
  ok("3 y no vuelve a aparecer", !S.getState().queue.some((e) => e.type === "rank"));

  // ===== 4) NUNCA retrocede aunque se borren entrenos / baje la XP =====
  const peakBefore = S.getState().xpPeak;
  const s3 = snap(5, 20, 3000, 2);       // casi todo borrado: XP derivada ≈ 300
  S.getState().syncFromStats(s3, today, false);
  st = S.getState();
  ok("4 el rango no baja (Plata III = 6)", st.rankPeak === 6, st.rankPeak);
  ok("4 el XP efectivo no baja", st.xp >= peakBefore, [st.xp, peakBefore]);
  ok("4 el nivel no baja", S.getState().xp >= peakBefore);
  ok("4 el marco automático sigue siendo el de su rango", resolveActiveFrame("auto", 0, [], st.rankPeak).label === "Plata III");
  ok("4 no se encola ningún 'descenso'", !st.queue.some((e) => e.type === "rank"));
  ok("4 volver a entrenar desde cero no re-celebra", (() => { S.getState().syncFromStats(snap(50, 400, 80000, 14), today, false); return S.getState().celebratedRank >= 6; })());

  // ===== 5) Persistencia =====
  await tick();
  const saved = JSON.parse(mem.get(KEY));
  ok("5 se guarda xpPeak, rankPeak y celebratedRank", saved.xpPeak >= peakBefore && saved.rankPeak >= 6 && saved.celebratedRank >= 6, saved);

  // ===== 6) Resolución del marco activo =====
  const rf = (sel, days, ev, peak) => resolveActiveFrame(sel, days, ev, peak);
  ok("6 'none' = sin marco", rf("none", 99, [], 9) === null);
  ok("6 auto = rango actual con insignia", rf("auto", 0, [], 9).label === "Oro III" && rf("auto", 0, [], 9).sub === 3);
  ok("6 marco de un rango ya superado (limpio, sin insignia)", rf("rank_bronce", 0, [], 9).label === "Bronce" && rf("rank_bronce", 0, [], 9).sub === undefined);
  ok("6 marco del rango actual lleva insignia", rf("rank_oro", 0, [], 9).label === "Oro III");
  ok("6 marco de rango NO alcanzado → vuelve al actual", rf("rank_titan", 0, [], 9).label === "Oro III");
  ok("6 constancia vigente", rf("gold", 70, [], 9).label === "Constancia 60");
  ok("6 constancia perdida → marco de rango (nunca vacío)", rf("gold", 10, [], 9).label === "Oro III");
  const ev0 = EVENT_FRAMES[0];
  ok("6 marco de evento conseguido", rf(ev0.id, 0, [ev0.id], 9).id === ev0.id);
  ok("6 marco de evento NO conseguido → rango", rf(ev0.id, 0, [], 9).label === "Oro III");
  ok("6 id desconocido → rango", rf("inexistente", 0, [], 0).label === "Hierro III");
  ok("6 un usuario nuevo tiene marco desde el inicio (Hierro III)", rf("auto", 0, [], 0).label === "Hierro III");

  // ===== 7) Foto que no existe (p. ej. tras restaurar) =====
  mem.set(KEY, JSON.stringify({ photoUri: "file:///doc/perdida.jpg", xp: 100, claimed: {} }));
  await S.getState().load();
  ok("7 foto inexistente se descarta", S.getState().photoUri === null);
  mem.set(KEY, "{ esto no es json");
  await S.getState().load();
  ok("7 guardado corrupto no rompe la app", S.getState().loaded === true);

  // ===== 8) Respaldo: sin foto, con progreso =====
  mem.set(KEY, JSON.stringify({ photoUri: "file:///doc/existe.jpg", tenureDays: 3, selectedFrame: "rank_plata", xp: 6000, xpPeak: 6000, rankPeak: 9, celebratedRank: 9, bonusXp: 400, claimed: { "2026-11-23:perfect": 200 }, eventFrames: [], titleIds: [], celebratedLevel: 11, attrPoints: { fuerza: 700, resistencia: 120, disciplina: 340 }, seasonCursor: 11, seasonLog: { "10": { index: 10, number: 11, start: "2026-10-12", end: "2026-11-08", daysTrained: 14, goalDays: 12, completed: true, sets: 0, volumeKg: 0, minutes: 0, bestRun: 3, challenges: 0, perfectWeeks: 0, challengeXp: 0 } } }));
  ok("8 el progreso del perfil está en la lista de respaldo", backup.BACKUP_ASYNC_KEYS.includes(KEY));
  const collected = await backup.collectState();
  const inBackup = JSON.parse(collected.asyncStorage[KEY]);
  ok("8 respaldo sin la ruta de la foto", inBackup.photoUri === null, inBackup.photoUri);
  ok("8 respaldo con XP y rango", inBackup.xpPeak === 6000 && inBackup.rankPeak === 9);
  ok("8 la copia local NO se modifica", JSON.parse(mem.get(KEY)).photoUri === "file:///doc/existe.jpg");

  // ===== 9) Restauración en un teléfono NUEVO (sin datos locales) =====
  mem.delete(KEY); remoteState = { version: 1, savedAt: Date.now(), asyncStorage: { [KEY]: collected.asyncStorage[KEY] }, tables: {} };
  const r1 = await backup.restoreAppState();
  ok("9 restaura", r1.restored === true, r1);
  await tick();
  st = S.getState();
  ok("9 el rango vuelve (Oro III = 9)", st.rankPeak === 9 && st.xpPeak === 6000, [st.rankPeak, st.xpPeak]);
  ok("9 el XP de retos cobrados vuelve", st.bonusXp === 400 && st.claimed["2026-11-23:perfect"] === 200);
  ok("9 la foto vieja NO se restaura", st.photoUri === null);
  ok("9 sin re-celebrar ascensos antiguos", st.celebratedRank === 9);
  ok("9 las temporadas cerradas vuelven (con su cursor)", st.seasonCursor === 11 && st.seasonLog["10"] && st.seasonLog["10"].daysTrained === 14, [st.seasonCursor, st.seasonLog]);
  ok("9 los atributos vuelven", st.attrPoints.fuerza === 700 && st.attrPoints.resistencia === 120 && st.attrPoints.disciplina === 340, st.attrPoints);

  // ===== 10) Restaurar con progreso local MAYOR: nunca retrocede =====
  mem.set(KEY, JSON.stringify({ photoUri: "file:///doc/existe.jpg", selectedFrame: "auto", xp: 9500, xpPeak: 9500, rankPeak: 10, celebratedRank: 10, bonusXp: 100, claimed: { "2026-12-01:log5": 100 }, eventFrames: ["x"], titleIds: ["t1"], celebratedLevel: 14, attrPoints: { fuerza: 900, resistencia: 50, disciplina: 100 }, seasonCursor: 12, seasonLog: { "9": { index: 9, number: 10, start: "2026-09-14", end: "2026-10-11", daysTrained: 6, goalDays: 12, completed: false, sets: 0, volumeKg: 0, minutes: 0, bestRun: 2, challenges: 0, perfectWeeks: 0, challengeXp: 0 } }, share: { name: false, photo: true, rank: true, level: true, attrs: true, stats: true, volume: false } }));
  await S.getState().load();
  const r2 = await backup.restoreAppState();
  await tick();
  st = S.getState();
  ok("10 se queda con el mayor (el local: rango 10)", r2.restored && st.rankPeak === 10 && st.xpPeak === 9500, [st.rankPeak, st.xpPeak]);
  ok("10 une retos cobrados de ambos lados", st.claimed["2026-12-01:log5"] === 100 && st.claimed["2026-11-23:perfect"] === 200);
  ok("10 bono ≥ suma de lo cobrado", st.bonusXp >= 300, st.bonusXp);
  ok("10 conserva su foto local", st.photoUri === "file:///doc/existe.jpg");
  ok("10 temporadas: unión de ambos lados y cursor máximo", !!st.seasonLog["9"] && !!st.seasonLog["10"] && st.seasonCursor === 12, [Object.keys(st.seasonLog), st.seasonCursor]);
  ok("10 privacidad: manda la preferencia local", st.share.name === false && st.share.volume === false, st.share);
  ok("10 atributos: máximo por atributo entre local y respaldo", st.attrPoints.fuerza === 900 && st.attrPoints.resistencia === 120 && st.attrPoints.disciplina === 340, st.attrPoints);

  // ===== 11) MISIÓN DEL DÍA (modo día ocupado) =====
  const fresh0 = () => { mem.set(KEY, JSON.stringify({ xp: 0, bonusXp: 0, claimed: {} })); S.setState({ queue: [] }); return S.getState().load(); };
  const mk = (days, sets, vol, best, extra = {}) => Object.assign(snap(days, sets, vol, best), extra);
  const yesterday = "2026-12-04", before2 = "2026-12-03";
  const busyKeys = () => Object.keys(S.getState().claimed).filter((k) => k.includes(":busy_")).sort();
  await fresh0();
  S.getState().syncFromStats(mk(5, 20, 3000, 2, { setsByDay: { [today]: 3 } }), today, false); // 7,5 min: aún no es Chispa
  ok("11 7,5 min no cobra nada", busyKeys().length === 0, busyKeys());
  const b0 = S.getState().bonusXp;
  S.getState().syncFromStats(mk(5, 20, 3000, 2, { setsByDay: { [today]: 4 } }), today, false); // 10 min = Chispa
  ok("11 10 min cobra Chispa (+5 XP)", S.getState().claimed[today + ":busy_chispa"] === 5 && S.getState().bonusXp === b0 + 5, [busyKeys(), S.getState().bonusXp - b0]);
  S.getState().syncFromStats(mk(5, 20, 3000, 2, { setsByDay: { [today]: 4 } }), today, false);
  ok("11 sincronizar de nuevo NO cobra dos veces", S.getState().bonusXp === b0 + 5);
  S.getState().syncFromStats(mk(5, 20, 3000, 2, { setsByDay: { [today]: 4 }, freeMinutesByDay: { [today]: 25 } }), today, false); // 10 + 25 = 35 min → Normal
  ok("11 los minutos de ejercicios libres también cuentan (35 min = Normal +10)", S.getState().claimed[today + ":busy_normal"] === 10 && S.getState().bonusXp === b0 + 15, S.getState().bonusXp - b0);
  S.getState().syncFromStats(mk(5, 20, 3000, 2, { setsByDay: { [today]: 24 } }), today, false); // 60 min → Overdrive
  ok("11 60 min cobra Overdrive (+20)", S.getState().claimed[today + ":busy_overdrive"] === 20 && S.getState().bonusXp === b0 + 35, S.getState().bonusXp - b0);
  ok("11 los 3 niveles del día suman 35 XP", busyKeys().length === 3);
  // si bajan los minutos (se borró un registro) lo cobrado NO se pierde
  S.getState().syncFromStats(mk(5, 20, 3000, 2, { setsByDay: { [today]: 1 } }), today, false);
  ok("11 lo ya cobrado no se pierde si bajan los minutos", S.getState().bonusXp === b0 + 35 && busyKeys().length === 3);

  // ayer también cuenta (entrenaste tarde y abriste la app al día siguiente); antes de ayer, no
  await fresh0();
  S.getState().syncFromStats(mk(5, 20, 3000, 2, { setsByDay: { [yesterday]: 12, [before2]: 24 } }), today, false);
  ok("11 ayer se cobra (Chispa + Normal)", S.getState().claimed[yesterday + ":busy_chispa"] === 5 && S.getState().claimed[yesterday + ":busy_normal"] === 10, busyKeys());
  ok("11 antes de ayer NO se cobra", !busyKeys().some((k) => k.startsWith(before2)), busyKeys());

  // poda: las misiones viejas se limpian, los retos semanales y semanas perfectas NO
  mem.set(KEY, JSON.stringify({ xp: 500, xpPeak: 500, bonusXp: 360, claimed: { "2026-11-01:busy_chispa": 5, "2026-11-02:train4": 150, "2026-11-02:perfect": 200, "2026-12-01:busy_normal": 10 } }));
  await S.getState().load();
  const bBefore = S.getState().bonusXp;
  S.getState().syncFromStats(mk(5, 20, 3000, 2), today, false);
  const ck = S.getState().claimed;
  ok("11 poda: quita la misión de hace > 7 días", ck["2026-11-01:busy_chispa"] === undefined);
  ok("11 poda: conserva misión reciente, retos y semana perfecta", ck["2026-12-01:busy_normal"] === 10 && ck["2026-11-02:train4"] === 150 && ck["2026-11-02:perfect"] === 200, ck);
  ok("11 podar no resta XP", S.getState().bonusXp >= bBefore, [S.getState().bonusXp, bBefore]);

  // ===== 12) ATRIBUTOS RPG =====
  await fresh0();
  const stepsMap = { "2026-12-01": 8000, "2026-12-02": 12500, "2026-12-03": 90000 };   // 16 + 24 + 30 (tope diario)
  S.getState().syncFromStats(mk(44, 300, 60000, 12, { steps: stepsMap, freeByAttr: { fuerza: 40, resistencia: 90, movilidad: 15 } }), today, false);
  let ap = S.getState().attrPoints;
  ok("12 fuerza = 2/serie + 1/500 kg + libres (600+120+40)", ap.fuerza === 760, ap);
  ok("12 resistencia = pasos (con tope) + cardio libre (70+90)", ap.resistencia === 160, ap);
  const cd = Object.keys(S.getState().claimed).filter((k) => !k.endsWith(":perfect") && !k.includes(":busy_")).length;
  const pw = Object.keys(S.getState().claimed).filter((k) => k.endsWith(":perfect")).length;
  ok("12 disciplina = días×20 + racha×5 + retos×10 + perfectas×60 + movilidad", ap.disciplina === 44 * 20 + 12 * 5 + cd * 10 + pw * 60 + 15, [ap.disciplina, cd, pw]);
  const attrs = useAttributes();
  ok("12 useAttributes devuelve los 3 con nivel", attrs.length === 3 && attrs[0].def.id === "fuerza" && attrs[0].level === AT.attrLevel(760).level, attrs.map((a) => [a.def.id, a.level]));
  // NUNCA bajan aunque se borren datos
  const peakAttrs = { ...S.getState().attrPoints };
  S.getState().syncFromStats(mk(2, 10, 500, 1, { steps: {}, freeByAttr: { fuerza: 0, resistencia: 0, movilidad: 0 } }), today, false);
  ap = S.getState().attrPoints;
  ok("12 los atributos no bajan si se borran datos", ap.fuerza >= peakAttrs.fuerza && ap.resistencia >= peakAttrs.resistencia && ap.disciplina >= peakAttrs.disciplina, [peakAttrs, ap]);
  ok("12 y siguen subiendo cuando hay más", (() => { S.getState().syncFromStats(mk(44, 400, 90000, 12, { steps: stepsMap }), today, false); return S.getState().attrPoints.fuerza > peakAttrs.fuerza; })());
  await tick();
  ok("12 se persisten", JSON.parse(mem.get(KEY)).attrPoints.fuerza === S.getState().attrPoints.fuerza);
  // guardado antiguo (sin attrPoints) no rompe
  mem.set(KEY, JSON.stringify({ xp: 100, claimed: {} }));
  await S.getState().load();
  ok("12 guardado antiguo: atributos en cero sin romper", JSON.stringify(S.getState().attrPoints) === JSON.stringify({ fuerza: 0, resistencia: 0, disciplina: 0 }));
  S.getState().syncFromStats(mk(3, 30, 1000, 2), today, false);
  ok("12 guardado antiguo: la primera sincronización los calcula", S.getState().attrPoints.fuerza === 60 + 2, S.getState().attrPoints);

  // ===== 13) TEMPORADAS DE 28 DÍAS =====
  const SEA = "2026-12-05";                       // temporada 12 (9-nov … 6-dic)
  const NEXT = "2026-12-07";                      // lunes: abre la temporada 13
  const dayRange = (from, n, step = 1) => Array.from({ length: n }, (_, i) => P.shiftDay(from, i * step));
  const mkS = (trainingDays, extra = {}, forDay = SEA) => { const s0 = snapMod.buildSnapshot([], {}, {}, {}, null, forDay); s0.trainingDays = new Set(trainingDays); s0.totalSets = 100; s0.totalVolume = 20000; s0.streak = { current: 0, best: 3 }; return Object.assign(s0, extra); };
  const cl = () => S.getState().claimed;
  const bonus0 = () => S.getState().bonusXp;

  await fresh0();
  const in12 = dayRange("2026-11-09", 14, 2);     // 14 días dentro de la temporada 12
  S.getState().syncFromStats(mkS(in12), SEA, false);
  ok("13 primera sincronización: el cursor queda en la temporada en curso, sin avisos", S.getState().seasonCursor === 11 && Object.keys(S.getState().seasonLog).length === 0 && !S.getState().queue.some((e) => e.type === "season"), [S.getState().seasonCursor, S.getState().queue]);
  const bBeforeS = bonus0();
  S.getState().syncFromStats(mkS(in12, {}, NEXT), NEXT, false);   // cierra la temporada 12
  const sl = S.getState().seasonLog["11"];
  ok("13 al cerrar se guarda el resumen de la temporada", sl && sl.number === 12 && sl.daysTrained === 14 && sl.completed === true && sl.start === "2026-11-09" && sl.end === "2026-12-06", sl);
  ok("13 se celebra una sola vez la temporada cerrada", S.getState().queue.filter((e) => e.type === "season").length === 1 && S.getState().queue.find((e) => e.type === "season").index === 11, S.getState().queue);
  ok("13 meta cumplida: +100 XP una sola vez", cl()["2026-11-09:season"] === 100 && bonus0() - bBeforeS >= 100, [cl(), bonus0() - bBeforeS]);
  const bAfter = bonus0();
  S.getState().syncFromStats(mkS(in12, {}, NEXT), NEXT, false);
  S.getState().syncFromStats(mkS(in12, {}, NEXT), NEXT, false);
  ok("13 sincronizar de nuevo NO repite premio ni aviso", bonus0() === bAfter && S.getState().queue.filter((e) => e.type === "season").length === 1);
  ok("13 el rango no se toca por cerrar temporada", S.getState().rankPeak >= 0 && !S.getState().queue.some((e) => e.type === "rank" && e.index < 0));
  for (let i = 0; i < 10 && S.getState().queue.length; i++) S.getState().dismissCelebration();
  ok("13 al cerrar el aviso la cola queda vacía", S.getState().queue.length === 0);

  // primera sincronización JUSTO después de un cierre (≤ 7 días): se resume una sola vez
  await fresh0();
  S.getState().syncFromStats(mkS(in12, {}, NEXT), NEXT, false);   // primera vez, el 7-dic (la 12 cerró ayer)
  ok("13 instalar justo tras un cierre: se resume esa temporada", !!S.getState().seasonLog["11"] && S.getState().seasonLog["11"].daysTrained === 14 && S.getState().queue.some((e) => e.type === "season" && e.index === 11), [Object.keys(S.getState().seasonLog), S.getState().queue]);
  ok("13 …con su premio de meta una sola vez", cl()["2026-11-09:season"] === 100);
  ok("13 …y solo esa (sin avalancha de temporadas antiguas)", Object.keys(S.getState().seasonLog).join() === "11");
  await fresh0();
  S.getState().syncFromStats(mkS([]), NEXT, false);
  ok("13 instalar tras un cierre sin actividad: nada que mostrar", Object.keys(S.getState().seasonLog).length === 0 && !S.getState().queue.some((e) => e.type === "season"));
  await fresh0();
  const LATE = "2026-12-20";                                      // la 12 cerró hace 14 días
  S.getState().syncFromStats(mkS(in12, {}, LATE), LATE, false);
  ok("13 primera vez 14 días después del cierre: silencio (sin resúmenes retroactivos)", Object.keys(S.getState().seasonLog).length === 0 && !S.getState().queue.some((e) => e.type === "season") && S.getState().seasonCursor === 12);

  // defensa: el premio ya está cobrado pero el cursor quedó atrasado (p. ej. un respaldo parcial) → NO se paga de nuevo
  mem.set(KEY, JSON.stringify({ xp: 0, bonusXp: 100, claimed: { "2026-11-09:season": 100 }, seasonCursor: 11 }));
  S.setState({ queue: [] });
  await S.getState().load();
  const bGuard = bonus0();
  S.getState().syncFromStats(mkS(in12, {}, NEXT), NEXT, false);
  ok("13 el premio de temporada ya cobrado no se paga de nuevo aunque el cursor esté atrasado", bonus0() === bGuard && cl()["2026-11-09:season"] === 100, [bonus0() - bGuard, cl()]);
  ok("13 …pero el resumen sí se guarda", !!S.getState().seasonLog["11"] && S.getState().seasonLog["11"].completed === true);

  // marcos de temporada
  ok("13 una temporada completada se cuenta", countCompletedSeasons(S.getState().seasonLog) === 1 && useSeasonsDone() === 1);
  ok("13 marco de temporada desbloqueado se aplica", resolveActiveFrame("season_1", 0, [], 9, 1).id === "season_1");
  ok("13 marco de temporada BLOQUEADO vuelve al rango", resolveActiveFrame("season_3", 0, [], 9, 1).label === "Oro III");
  ok("13 el rango no cambia por tener marco de temporada", resolveActiveFrame("auto", 0, [], 9, 12).label === "Oro III");
  ok("13 sin temporadas completadas no desbloquea nada", resolveActiveFrame("season_1", 0, [], 9, 0).label === "Oro III");

  // no completada: se registra y se celebra, pero sin XP extra
  await fresh0();
  S.getState().syncFromStats(mkS(dayRange("2026-11-09", 5)), SEA, false);
  const b2 = bonus0();
  S.getState().syncFromStats(mkS(dayRange("2026-11-09", 5), {}, NEXT), NEXT, false);
  ok("13 temporada no completada: se registra y se celebra", S.getState().seasonLog["11"] && S.getState().seasonLog["11"].completed === false && S.getState().queue.some((e) => e.type === "season"));
  ok("13 temporada no completada: sin bono (sin castigo, solo sin premio)", cl()["2026-11-09:season"] === undefined && bonus0() === b2, [cl(), bonus0() - b2]);
  ok("13 una no completada NO cuenta para los marcos", countCompletedSeasons(S.getState().seasonLog) === 0);

  // temporada vacía: no se muestra nada negativo
  await fresh0();
  S.getState().syncFromStats(mkS([]), SEA, false);
  S.getState().syncFromStats(mkS([], {}, NEXT), NEXT, false);
  ok("13 temporada vacía: ni resumen ni aviso (nada que castigue)", Object.keys(S.getState().seasonLog).length === 0 && !S.getState().queue.some((e) => e.type === "season") && S.getState().seasonCursor === 12);

  // varias temporadas sin abrir la app: se guardan todas, se celebra la última con datos
  mem.set(KEY, JSON.stringify({ xp: 0, claimed: {}, seasonCursor: 9 }));
  S.setState({ queue: [] });
  await S.getState().load();
  const d10 = dayRange("2026-09-14", 13, 2);          // temporada 10 (índice 9): 14-sep … 11-oct
  const d11 = dayRange("2026-10-12", 4);              // temporada 11 (índice 10): 12-oct … 8-nov
  S.getState().syncFromStats(mkS([...d10, ...d11], {}, NEXT), NEXT, false);
  const keys = Object.keys(S.getState().seasonLog).sort();
  ok("13 varias temporadas sin abrir: se guardan las que tuvieron actividad", keys.join() === "10,9", keys);
  ok("13 y se celebra solo la última", S.getState().queue.filter((e) => e.type === "season").length === 1 && S.getState().queue.find((e) => e.type === "season").index === 10);
  ok("13 el premio de meta solo en las completadas (la 10 sí, la 11 no)", cl()["2026-09-14:season"] === 100 && cl()["2026-10-12:season"] === undefined, cl());

  // ===== 14) REGRESO TRAS UNA PAUSA =====
  await fresh0();
  const bc = bonus0();
  S.getState().syncFromStats(mkS(["2026-11-20", SEA]), SEA, false);   // 14 días de descanso
  ok("14 regreso tras 14 días: se celebra", S.getState().queue.some((e) => e.type === "comeback" && e.rest === 14 && e.xp === 25), S.getState().queue);
  ok("14 +25 XP, una vez", cl()[SEA + ":comeback"] === 25 && bonus0() - bc === 25, [cl(), bonus0() - bc]);
  S.getState().syncFromStats(mkS(["2026-11-20", SEA]), SEA, false);
  ok("14 sincronizar de nuevo no lo repite", bonus0() - bc === 25 && S.getState().queue.filter((e) => e.type === "comeback").length === 1);
  ok("14 el regreso no toca el rango ni el XP máximo", S.getState().xpPeak >= 0 && S.getState().rankPeak >= 0);
  await fresh0();
  S.getState().syncFromStats(mkS(["2026-12-01", SEA]), SEA, false);    // solo 3 días de descanso
  ok("14 una pausa corta no es 'regreso'", !S.getState().queue.some((e) => e.type === "comeback") && cl()[SEA + ":comeback"] === undefined);
  await fresh0();
  S.getState().syncFromStats(mkS(["2026-11-01"]), SEA, false);          // hoy NO entrenó
  ok("14 si hoy no entrenó no hay regreso", !S.getState().queue.some((e) => e.type === "comeback"));

  // los bonos nuevos NO cuentan como "retos semanales" para Disciplina
  await fresh0();
  S.getState().syncFromStats(mkS(["2026-11-20", SEA]), SEA, false);
  S.getState().syncFromStats(mkS(["2026-11-20", SEA], {}, NEXT), NEXT, false);
  const weekly = Object.keys(cl()).filter((k) => !k.endsWith(":perfect") && !k.includes(":busy_") && !k.endsWith(":comeback") && !k.endsWith(":season")).length;
  const perf = Object.keys(cl()).filter((k) => k.endsWith(":perfect")).length;
  const apx = S.getState().attrPoints;
  ok("14 el regreso quedó cobrado (hay un bono que NO es reto semanal)", Object.keys(cl()).some((k) => k.endsWith(":comeback")), Object.keys(cl()));
  ok("14 Disciplina = días×20 + racha×5 + SOLO retos semanales×10 + perfectas×60 (el regreso no suma como reto)", apx.disciplina === 2 * 20 + 3 * 5 + weekly * 10 + perf * 60, [apx.disciplina, 2 * 20 + 3 * 5 + weekly * 10 + perf * 60, Object.keys(cl())]);

  // ===== 15) PRIVACIDAD DE LAS TARJETAS =====
  mem.set(KEY, JSON.stringify({ xp: 0, claimed: {} }));
  await S.getState().load();
  ok("15 por defecto se muestra todo (como antes)", JSON.stringify(S.getState().share) === JSON.stringify(SO.DEFAULT_SHARE) && Object.values(S.getState().share).every(Boolean));
  S.getState().setShareOption("name", false);
  S.getState().setShareOption("volume", false);
  ok("15 ocultar nombre y volumen", S.getState().share.name === false && S.getState().share.volume === false && S.getState().share.rank === true);
  await tick();
  ok("15 la preferencia se guarda", JSON.parse(mem.get(KEY)).share.name === false);
  await S.getState().load();
  ok("15 la preferencia sobrevive al reinicio", S.getState().share.name === false && S.getState().share.volume === false);
  mem.set(KEY, JSON.stringify({ xp: 0, share: "basura" }));
  await S.getState().load();
  ok("15 dato corrupto = valores por defecto", Object.values(S.getState().share).every(Boolean));
  mem.set(KEY, JSON.stringify({ xp: 0, share: { name: false, rank: "sí", volume: 0 } }));
  await S.getState().load();
  ok("15 solo se aceptan booleanos (lo demás vuelve al defecto)", S.getState().share.name === false && S.getState().share.rank === true && S.getState().share.volume === true, S.getState().share);
  ok("15 sanitizeShare completa lo que falta", JSON.stringify(SO.sanitizeShare({ attrs: false })) === JSON.stringify({ ...SO.DEFAULT_SHARE, attrs: false }));

  // ===== 16) Guardado antiguo (de antes de la fase 4) =====
  S.setState({ queue: [] });
  mem.set(KEY, JSON.stringify({ photoUri: null, xp: 2500, bonusXp: 0, claimed: {}, celebratedLevel: 3, xpPeak: 2500, rankPeak: 5, celebratedRank: 5, attrPoints: { fuerza: 10, resistencia: 0, disciplina: 5 } }));
  await S.getState().load();
  ok("16 guardado previo: cursor -1, sin temporadas, privacidad por defecto", S.getState().seasonCursor === -1 && Object.keys(S.getState().seasonLog).length === 0 && Object.values(S.getState().share).every(Boolean));
  S.getState().syncFromStats(mkS(dayRange("2026-11-09", 3)), SEA, false);
  ok("16 primera sincronización: sin avisos retroactivos", !S.getState().queue.some((e) => e.type === "season" || e.type === "comeback") && S.getState().seasonCursor === 11);

  console.log(`\n${pass} comprobaciones OK, ${fail} fallaron`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("ERROR DE EJECUCIÓN:", e && e.stack || e); process.exit(2); });
