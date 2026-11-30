/**
 * test-cloud-e2e.js - Prueba de extremo a extremo de sync + cuenta + restauración.
 * Usa SQLite REAL (node:sqlite, requiere Node 22+) con tu esquema local y una "nube"
 * simulada que valida claves foráneas y columnas contra supabase/*.sql.
 * Uso:  npm run test:cloud
 * Simula: teléfono A sube todo -> vincula cuenta -> teléfono B (reinstalación) restaura.
 */
const Module = require("module"), fs = require("fs"), path = require("path");
const ts = require("typescript");
const { DatabaseSync } = require("node:sqlite");
const ROOT = path.resolve(__dirname, "..");

// ---------- loader TS + alias @/ ----------
require.extensions[".ts"] = (m, f) => {
  const out = ts.transpileModule(fs.readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } });
  m._compile(out.outputText, f);
};
const ENV = { current: null };
const mocks = {
  "@/modules/persistence/db": () => ({
    openDatabase: async () => ENV.current.db,
    queryAsync: async (db, sql, args = []) => db.__sql.prepare(sql).all(...args),
    execAsync: async (db, sql, args = []) => { db.__sql.prepare(sql).run(...args); },
    queryFirstAsync: async (db, sql, args = []) => db.__sql.prepare(sql).all(...args)[0] ?? null,
  }),
  "./supabaseClient": () => ({
    SUPABASE_CONFIGURED: true,
    getSupabase: async () => makeFakeSupabase(),
    resetSupabaseClient: () => { ENV.current.resets++; },
    pingDevicePresence: async () => { REMOTE.devices.add(ENV.current.deviceId); },
  }),
  "./deviceIdentity": () => ({
    getCachedDeviceId: () => ENV.current.deviceId,
    adoptDeviceId: async (id) => { ENV.current.deviceId = id; },
  }),
  "@react-native-async-storage/async-storage": () => ({ __esModule: true, default: {
    getItem: async (k) => ENV.current.store.get(k) ?? null,
    setItem: async (k, v) => { ENV.current.store.set(k, v); },
    removeItem: async (k) => { ENV.current.store.delete(k); },
    multiSet: async (pairs) => { for (const [k, v] of pairs) ENV.current.store.set(k, v); },
  }}),
  "react-native": () => ({ Linking: { addEventListener() {}, getInitialURL: async () => null, openURL: async () => {} }, AppState: { addEventListener() {} } }),
  "@/store/settingsStore": () => ({ useSettingsStore: { getState: () => ({ loadFromStorage: async () => { ENV.current.settingsReloaded = true; } }) } }),
};
const origLoad = Module._load;
Module._load = function (req, parent, isMain) {
  if (mocks[req]) return mocks[req]();
  if (req.startsWith("@/")) req = path.join(ROOT, "src", req.slice(2));
  return origLoad.call(this, req, parent, isMain);
};

// ---------- columnas remotas válidas (parseadas de los .sql de Supabase) ----------
const remoteCols = {};
for (const f of ["schema.sql", "migration_v0.9_cuentas.sql"]) {
  const sql = fs.readFileSync(path.join(ROOT, "supabase", f), "utf8");
  for (const m of sql.matchAll(/create table if not exists (\w+) \(([\s\S]*?)\n\);/g)) {
    remoteCols[m[1]] = new Set(m[2].split("\n").map(l => l.trim()).filter(l => /^[a-z_0-9]+\s/.test(l) && !/^(primary key|foreign key|unique|constraint)/.test(l)).map(l => l.split(/\s+/)[0]));
  }
  for (const m of sql.matchAll(/alter table (\w+) add column if not exists (\w+)/g)) remoteCols[m[1]].add(m[2]);
}

// ---------- nube simulada ----------
const REMOTE = { devices: new Set(), tables: {}, links: new Map(), user: null };
const rt = (t) => (REMOTE.tables[t] ??= new Map());
const FK = {
  sets: [["workout_id", "workouts"], ["exercise_id", "exercises"]],
  rep_events: [["set_id", "sets"]],
  personal_records: [["exercise_id", "exercises"]],
};
function makeFakeSupabase() {
  return {
    auth: { getSession: async () => ({ data: { session: REMOTE.user ? { user: { id: REMOTE.user, email: "t@t.com", app_metadata: { provider: "email" } } } : null } }) },
    rpc: async (fn, args) => {
      if (fn === "link_account") {
        if (!REMOTE.user) return { data: null, error: { message: "not_authenticated" } };
        if (!REMOTE.links.has(REMOTE.user)) REMOTE.links.set(REMOTE.user, args.p_device_id);
        return { data: REMOTE.links.get(REMOTE.user), error: null };
      }
      return { data: null, error: null };
    },
    from(table) {
      const st = { table, filters: [], range: null, order: null, op: "select" };
      const exec = () => {
        if (st.op === "select") {
          let rows = [...rt(table).values()];
          for (const [c, v] of st.filters) rows = rows.filter(r => r[c] === v);
          if (st.order) rows.sort((a, b) => String(a[st.order]).localeCompare(String(b[st.order])));
          if (st.range) rows = rows.slice(st.range[0], st.range[1] + 1);
          return rows;
        }
      };
      const b = {
        select() { st.op = "select"; return b; },
        eq(c, v) { st.filters.push([c, v]); return b; },
        order(c) { st.order = c; return b; },
        range(a, z) { st.range = [a, z]; return b; },
        async maybeSingle() {
          if (table === "account_links") { const d = REMOTE.links.get(REMOTE.user); return { data: d ? { data_id: d } : null, error: null }; }
          const r = exec(); return { data: r[0] ?? null, error: null };
        },
        then(res, rej) {
          try { res({ data: exec(), error: null }); } catch (e) { rej(e); }
        },
        async insert(row) { return { error: null }; },
        async upsert(rows, opts) {
          rows = Array.isArray(rows) ? rows : [rows];
          const key = opts?.onConflict ?? "id";
          for (const r of rows) {
            const known = remoteCols[table];
            if (!known) return { error: { message: `tabla remota desconocida: ${table}` } };
            for (const c of Object.keys(r)) if (!known.has(c)) return { error: { message: `PGRST204 columna inexistente en ${table}: ${c}` } };
            if (r.device_id && !REMOTE.devices.has(r.device_id)) return { error: { message: `FK devices: ${r.device_id} no registrado` } };
            for (const [col, parent] of FK[table] ?? []) if (r[col] != null && !rt(parent).has(r[col])) return { error: { message: `FK ${table}.${col} -> ${parent}(${r[col]}) no existe` } };
            for (const [c, v] of Object.entries(r)) if (typeof v === "string" && /_at$/.test(c) && Number.isNaN(Date.parse(v))) return { error: { message: `timestamp inválido ${c}` } };
            rt(table).set(r[key], { ...r });
          }
          return { error: null };
        },
      };
      return b;
    },
  };
}

// ---------- entorno de "teléfono" ----------
function makePhone(name, deviceId) {
  const sql = new DatabaseSync(":memory:");
  for (const f of ["schema.sql", "schema_phase3.sql"]) sql.exec(fs.readFileSync(path.join(ROOT, "src/modules/persistence", f), "utf8"));
  sql.__sql = sql; // alias
  return { name, db: { __sql: sql }, sql, deviceId, store: new Map(), resets: 0 };
}
const sync = require(path.join(ROOT, "src/modules/cloud/syncService.ts"));
const account = require(path.join(ROOT, "src/modules/cloud/accountService.ts"));

let fails = 0;
const check = (name, cond, extra = "") => { console.log(cond ? "OK  " : "FAIL", name, cond ? "" : extra); if (!cond) fails++; };
const count = (p, t) => p.sql.prepare(`SELECT COUNT(*) c FROM ${t}`).get().c;

(async () => {
  // ===== Teléfono A: datos reales =====
  const A = makePhone("A", "androidA-aaaaaaaa-1111-2222-3333-444444444444");
  ENV.current = A;
  REMOTE.devices.add(A.deviceId);
  const now = Date.now();
  A.sql.exec(`
    INSERT INTO exercises(id,name,category,secondary_muscles,pose_config,is_custom,created_at,updated_at) VALUES('squat','Sentadilla','free_weight','["glutes"]','{"a":1}',0,${now},${now});
    INSERT INTO workouts(id,name,started_at,status,exercise_order,created_at,updated_at) VALUES('w1','Pierna',${now},'in_progress','["squat"]',${now},${now});
    INSERT INTO sets(id,workout_id,exercise_id,set_index,weight_kg,reps,tempo_sec,created_at,updated_at) VALUES('s1','w1','squat',1,100,5,'[2,0,1]',${now},${now}),('s2','w1','squat',2,100,5,NULL,${now},${now});
    INSERT INTO rep_events(id,set_id,rep_index,full_rom,biomechanics,timestamp_ms) VALUES('r1','s1',1,1,'{"rom":90}',${now});
    INSERT INTO personal_records(id,exercise_id,record_type,value,achieved_at,set_id) VALUES('pr1','squat','1rm',116,${now},'s1');
    INSERT INTO nutrition_logs(id,day,meal_name,kcal,logged_at,created_at,updated_at) VALUES('n1','2026-11-29','Desayuno',450,${now},${now},${now});
    INSERT INTO hydration_logs(id,day,ml,logged_at,created_at,updated_at) VALUES('h1','2026-11-29',500,${now},${now},${now});
    INSERT INTO body_metrics(id,weight_kg,waist_cm,neck_cm,calf_cm,source,measured_at,created_at,updated_at) VALUES('b1',82.5,88,38,37,'manual',${now},${now},${now});
  `);
  const rid = A.sql.prepare("SELECT name FROM sqlite_master WHERE name='routines'").get();
  A.sql.exec(`INSERT INTO routines(id,name,created_at,updated_at) VALUES('rt1','Mi rutina',${now},${now})`);
  A.store.set("aio_settings", JSON.stringify({ onboardingCompleted: true, weightKg: 82.5, gender: "male" }));
  A.store.set("aio_usda_key", "SECRETO");

  // 1) subida
  let guard = 0, last;
  do { last = await sync.drainSyncQueue(); guard++; } while ((last.pushed > 0 || last.failed > 0) && guard < 6 && last.failed === 0);
  check("A: la subida no falla", last.failed === 0, last.errorMessage);
  for (const t of ["workouts", "sets", "rep_events", "body_metrics", "nutrition_logs", "hydration_logs", "personal_records", "exercises"])
    check(`A: nube tiene ${t}`, rt(t).size > 0, `size=${rt(t).size}`);
  check("A: la nube guarda device_id de A", [...rt("sets").values()].every(r => r.device_id === A.deviceId));
  check("A: jsonb parseado (tempo_sec)", Array.isArray(rt("sets").get("s1").tempo_sec));
  check("A: timestamps en ISO", typeof rt("workouts").get("w1").started_at === "string");
  check("A: sin pendientes tras subir (la fila de 'routines' ya no bloquea)", (await sync.countPending()) === 0, String(await sync.countPending()));

  // 2) edición posterior de un entreno -> debe volver a subir
  A.sql.exec("UPDATE workouts SET status='completed' WHERE id='w1'");
  check("A: editar un entreno lo re-encola", (await sync.countPending()) === 1);
  await sync.drainSyncQueue();
  check("A: la nube recibe el estado 'completed'", rt("workouts").get("w1").status === "completed");

  // 3) vincular cuenta (primera vez)
  REMOTE.user = "user-1";
  const linkA = await account.linkAndRestore();
  check("A: primera vinculación no adopta", linkA.adopted === false);
  check("A: la cuenta posee el id de A", REMOTE.links.get("user-1") === A.deviceId);
  check("A: respaldo de estado subido", rt("app_state_backups").has(A.deviceId));
  const st = rt("app_state_backups").get(A.deviceId).state;
  check("A: respaldo incluye ajustes", !!st.asyncStorage.aio_settings);
  check("A: respaldo NO incluye la clave USDA", st.asyncStorage.aio_usda_key === undefined);
  check("A: respaldo incluye rutinas propias", st.tables.routines.length === 1);
  while ((await sync.drainSyncQueue()).pushed > 0);

  // ===== Teléfono B: reinstalación, con un dato local previo =====
  const B = makePhone("B", "androidB-bbbbbbbb-1111-2222-3333-444444444444");
  ENV.current = B;
  const t2 = Date.now();
  B.sql.exec(`INSERT INTO hydration_logs(id,day,ml,logged_at,created_at,updated_at) VALUES('hB','2026-11-30',250,${t2},${t2},${t2})`);
  check("B: arranca sin los datos de A", count(B, "workouts") === 0 && count(B, "exercises") === 0);
  const peek = await account.peekAccountDataId();
  check("B: detecta que la cuenta ya tiene datos", peek === A.deviceId);

  const linkB = await account.linkAndRestore();
  check("B: adopta la identidad de la cuenta", linkB.adopted === true && B.deviceId === A.deviceId);
  check("B: recreó el cliente de nube", B.resets === 1);
  check("B: restauró entrenos", count(B, "workouts") === 1);
  check("B: restauró series (con FK a ejercicios)", count(B, "sets") === 2, `sets=${count(B, "sets")}`);
  check("B: restauró repeticiones", count(B, "rep_events") === 1);
  check("B: restauró récord personal", count(B, "personal_records") === 1);
  check("B: restauró comida y agua", count(B, "nutrition_logs") === 1 && count(B, "hydration_logs") === 2);
  const bm = B.sql.prepare("SELECT * FROM body_metrics WHERE id='b1'").get();
  check("B: restauró medidas (cintura, cuello, pantorrilla)", bm && bm.waist_cm === 88 && bm.neck_cm === 38 && bm.calf_cm === 37, JSON.stringify(bm));
  const w = B.sql.prepare("SELECT * FROM workouts WHERE id='w1'").get();
  check("B: fechas vuelven como milisegundos", typeof w.started_at === "number" && w.status === "completed", JSON.stringify(w));
  const s1 = B.sql.prepare("SELECT tempo_sec FROM sets WHERE id='s1'").get();
  check("B: JSON vuelve como texto", s1.tempo_sec === "[2,0,1]", s1.tempo_sec);
  check("B: ajustes restaurados en AsyncStorage", JSON.parse(B.store.get("aio_settings") ?? "{}").weightKg === 82.5);
  check("B: se recargó el store de ajustes", B.settingsReloaded === true);
  check("B: rutina propia restaurada", count(B, "routines") === 1);
  check("B: no se filtró la clave USDA", B.store.get("aio_usda_key") === undefined);

  // lo restaurado no se vuelve a subir; lo local previo sí
  const pend = B.sql.prepare("SELECT table_name, record_id FROM sync_queue WHERE synced_at IS NULL AND table_name IN ('workouts','sets','rep_events','body_metrics','nutrition_logs','hydration_logs','personal_records')").all();
  check("B: solo queda pendiente el agua local previa", pend.length === 1 && pend[0].record_id === "hB", JSON.stringify(pend));
  while ((await sync.drainSyncQueue()).pushed > 0);
  const hB = rt("hydration_logs").get("hB");
  check("B: el dato local previo subió bajo el id de la cuenta", hB && hB.device_id === A.deviceId);
  check("B: la nube no duplicó nada de A", rt("sets").size === 2 && rt("workouts").size === 1);

  console.log(fails ? `\n${fails} PRUEBAS FALLARON` : "\nTODAS LAS PRUEBAS PASARON");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error("ERROR EN HARNESS:", e); process.exit(2); });
