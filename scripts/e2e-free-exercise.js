// Prueba de punta a punta: código REAL de ejercicios libres + SQLite REAL (esquema de la app).
// Uso (desde la raíz del repo, Node >= 22.5 por `node:sqlite`):  node --no-warnings scripts/e2e-free-exercise.js .
const fs=require("fs"),path=require("path");
let ts; try { ts = require("typescript"); } catch { ts = require(require("child_process").execSync("npm root -g").toString().trim() + "/typescript"); }
const {DatabaseSync}=require("node:sqlite");
process.chdir(process.argv[2]);

// ---- adaptador de expo-sqlite sobre node:sqlite ----
const raw=new DatabaseSync(":memory:");
for(const f of ["schema.sql","schema_phase3.sql","schema_phase4.sql"]) raw.exec(fs.readFileSync("src/modules/persistence/"+f,"utf8"));
const db={
  getAllAsync:async(sql,a=[])=>raw.prepare(sql).all(...a),
  runAsync:async(sql,a=[])=>raw.prepare(sql).run(...a),
  execAsync:async(sql)=>raw.exec(sql),
  withTransactionAsync:async(fn)=>{raw.exec("BEGIN");try{await fn();raw.exec("COMMIT")}catch(e){raw.exec("ROLLBACK");throw e}}
};
const adapter={openDatabase:async()=>db,queryAsync:(d,s,a)=>d.getAllAsync(s,a),execAsync:(d,s,a)=>d.runAsync(s,a).then(()=>undefined),
  queryFirstAsync:async(d,s,a)=>(await d.getAllAsync(s,a))[0]};

// ---- cargador mínimo (módulos de la app reales; librerías externas simuladas) ----
const cache=new Map();
const mock=(n)=>new Proxy(function(){},{get:(t,p)=>p==="__esModule"?false:p==="then"?undefined:typeof p==="symbol"?undefined:mock(n+"."+String(p)),apply:()=>mock(n+"()"),construct:()=>mock("new "+n)});
const ASSET=/\.(png|jpe?g|gif|webp|mp4|otf|ttf|sql|mp3|wav|svg)$/i;
const resolveFile=b=>{for(const e of ["",".ts",".tsx",".js","/index.ts","/index.tsx"]){try{if(fs.statSync(b+e).isFile())return b+e}catch{}}return null};
function load(file){
  file=path.resolve(file);
  if(/persistence[\\/]db\.ts$/.test(file)) return adapter;
  if(cache.has(file)) return cache.get(file).exports;
  const mod={exports:{}};cache.set(file,mod);
  const js=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS,esModuleInterop:true},fileName:file}).outputText;
  const req=id=>{
    if(ASSET.test(id))return 1;
    let t=null;
    if(id.startsWith("@/"))t=resolveFile(path.resolve("src",id.slice(2)));else if(id.startsWith("."))t=resolveFile(path.resolve(path.dirname(file),id));
    if(t)return load(t);
    if(id.startsWith("@/")||id.startsWith("."))throw new Error("no se encuentra "+id+" desde "+file);
    return mock(id);
  };
  new Function("exports","require","module","__filename","__dirname","console","process","__DEV__",js)(mod.exports,req,mod,file,path.dirname(file),console,{env:{}},false);
  return mod.exports;
}

let pass=0,fail=0;
const ok=(label,cond,extra)=>{if(cond)pass++;else{fail++;console.log("FALLA:",label,extra!==undefined?JSON.stringify(extra):"")}};
const q=(s,a=[])=>raw.prepare(s).all(...a);

(async()=>{
  const repo=load("src/modules/freeExercise/freeRepo.ts");
  const statsQ=load("src/modules/freeExercise/freeStatsQuery.ts");
  const freeXp=load("src/modules/freeExercise/freeXp.ts");
  const snap=load("src/modules/stats/snapshot.ts");
  const xp=load("src/modules/avatar/xp.ts");
  const days=load("src/modules/stats/days.ts");

  // 1) Actividad de tiempo
  const a=await repo.saveFreeActivity({name:"Bici estacionaria",metric:"duration",minutes:30,effort:"intenso"});
  ok("1 xp 30min intenso = 42",a.xp===42,a);
  const r1=q("SELECT * FROM free_activities WHERE id=?",[a.id])[0];
  ok("1 fila guardada con source free_exercise",r1&&r1.source==="free_exercise"&&r1.metric==="duration"&&r1.minutes===30&&r1.name_key==="bici estacionaria",r1);
  ok("1 no crea series",q("SELECT COUNT(*) c FROM sets")[0].c===0);
  ok("1 encolada para sincronizar",q("SELECT COUNT(*) c FROM sync_queue WHERE table_name='free_activities' AND record_id=?",[a.id])[0].c===1);

  // 2) Fuerza: Press libre 4x12 con 30 kg (ejercicio que NO está en el catálogo)
  const b=await repo.saveFreeActivity({name:"Press libre",metric:"strength",sets:4,reps:12,weightKg:30,effort:"moderado"});
  const ex=q("SELECT * FROM exercises WHERE id='free_press_libre'")[0];
  ok("2 crea ejercicio personalizado (is_custom=1)",ex&&ex.is_custom===1&&ex.name==="Press libre",ex);
  const sets=q("SELECT * FROM sets WHERE exercise_id='free_press_libre' ORDER BY set_index");
  ok("2 crea 4 series reales con los valores del usuario",sets.length===4&&sets.every(s=>s.weight_kg===30&&s.reps===12&&s.volume_kg===360),sets.length);
  ok("2 series indexadas 1..4",sets.map(s=>s.set_index).join()==="1,2,3,4");
  ok("2 volumen del entreno = 1440",q("SELECT total_volume_kg v FROM workouts WHERE id=?",[b.workoutId])[0].v===1440);
  ok("2 xp mostrado = 11",b.xp===11,b.xp);
  ok("2 primer registro: no es récord superado",b.isPR===false);
  ok("2 guarda 4 ids de series",JSON.parse(q("SELECT set_ids s FROM free_activities WHERE id=?",[b.id])[0].s).length===4);
  ok("2 fila libre enlazada al entreno y ejercicio",q("SELECT workout_id w, exercise_id e FROM free_activities WHERE id=?",[b.id])[0].w===b.workoutId);

  // 3) Récord personal al mejorar
  const c=await repo.saveFreeActivity({name:"press LIBRE",metric:"strength",sets:3,reps:12,weightKg:35,effort:"intenso"});
  ok("3 mismo ejercicio (nombre normalizado) y récord detectado",c.isPR===true&&q("SELECT COUNT(*) c FROM exercises WHERE id LIKE 'free_press%'")[0].c===1,c);
  ok("3 series acumuladas con índice continuo",q("SELECT MAX(set_index) m FROM sets WHERE exercise_id='free_press_libre'")[0].m===7);

  // 4) Validación (mensajes en español, no se guarda nada)
  const before=q("SELECT COUNT(*) c FROM free_activities")[0].c;
  for(const [label,inp,msg] of [
    ["nombre vacío",{name:"  ",metric:"duration",minutes:20,effort:"suave"},"nombre"],
    ["minutos negativos",{name:"x",metric:"duration",minutes:-5,effort:"suave"},"duración"],
    ["sin series",{name:"x",metric:"strength",sets:0,reps:10,effort:"suave"},"series"],
    ["reps absurdas",{name:"x",metric:"strength",sets:1,reps:5000,effort:"suave"},"repeticiones"],
    ["distancia vacía",{name:"x",metric:"distance",effort:"suave"},"distancia"]]){
    let err=null;try{await repo.saveFreeActivity(inp)}catch(e){err=e.message}
    ok("4 rechaza "+label,err&&err.toLowerCase().includes(msg),err);
  }
  ok("4 nada se guardó con datos inválidos",q("SELECT COUNT(*) c FROM free_activities")[0].c===before);

  // 5) Todo o nada: si falla el registro, no quedan series huérfanas
  const setsBefore=q("SELECT COUNT(*) c FROM sets")[0].c, volBefore=q("SELECT SUM(total_volume_kg) v FROM workouts")[0].v;
  let failed=false;try{await repo.saveFreeActivity({name:"Dominadas",metric:"strength",sets:3,reps:8,weightKg:0,effort:"moderado",performedAt:NaN})}catch(e){failed=true}
  ok("5 el guardado falla",failed);
  ok("5 rollback: sin series huérfanas",q("SELECT COUNT(*) c FROM sets")[0].c===setsBefore);
  ok("5 rollback: volumen intacto",q("SELECT SUM(total_volume_kg) v FROM workouts")[0].v===volBefore);

  // 6) Plantillas y autocompletado con historial propio
  await repo.saveFreeActivity({name:"Bici estacionaria",metric:"duration",minutes:45,effort:"moderado"});
  const tpl=await repo.listFrequent(10);
  ok("6 plantilla más usada primero (Bici x2)",tpl[0].name==="Bici estacionaria"&&tpl[0].count===2&&tpl[0].minutes===45,tpl[0]);
  ok("6 plantilla guarda valores de la última vez",tpl[0].effort==="moderado");
  ok("6 autocompleta desde historial",(await repo.suggestNames("bic")).includes("Bici estacionaria"));
  ok("6 sin coincidencia exacta duplicada",!(await repo.suggestNames("bici estacionaria")).includes("Bici estacionaria"));

  // 7) Estadísticas y XP: lo libre cuenta
  const rows=await statsQ.loadFreeStatRows();
  ok("7 stats solo lee actividades sin series",rows.length===2&&rows.every(r=>r.metric!=="strength"),rows.length);
  const free=freeXp.summarizeFree(rows.map(r=>({day:days.dayKey(r.performed_at),metric:r.metric,minutes:r.minutes,distanceKm:r.distance_km,rounds:r.rounds,effort:r.effort,rpe:r.rpe})));
  const today=days.todayKey();
  ok("7 hoy cuenta como día entrenado",free.days.has(today));
  ok("7 xp libre = 42 + 45 = 87 (bajo el tope de 150)",free.xpTotal===87,free.xpTotal);
  const setRows=q(`SELECT s.created_at, s.weight_kg, s.reps, s.volume_kg, s.est_1rm_kg, s.exercise_id, e.primary_muscle, s.workout_id FROM sets s LEFT JOIN exercises e ON e.id = s.exercise_id ORDER BY s.created_at ASC`);
  const withFree=snap.buildSnapshot(setRows,{}, {}, {}, null, today, free);
  const without=snap.buildSnapshot(setRows,{}, {}, {}, null, today);
  ok("7 Snapshot incluye freeXp",withFree.freeXp===87,withFree.freeXp);
  ok("7 Snapshot sin libres sigue igual (compatibilidad)",without.freeXp===0&&without.trainingDays.size===1);
  ok("7 derivedXp sube exactamente el XP libre",xp.derivedXp(withFree)-xp.derivedXp(without)===87,[xp.derivedXp(withFree),xp.derivedXp(without)]);

  // 8) Día entrenado SOLO por actividad libre (sin series ese día)
  const onlyFree=snap.buildSnapshot([],{}, {}, {}, null, today, free);
  ok("8 un día solo con actividad libre cuenta como entrenado",onlyFree.trainingDays.has(today)&&onlyFree.streak.current>=1,[...onlyFree.trainingDays]);

  // 9) Borrado: limpia series, récords y volumen; se sincroniza el borrado
  const queueBefore=q("SELECT COUNT(*) c FROM sync_queue WHERE table_name='free_activities'")[0].c;
  await repo.deleteFreeActivity(c.id);
  ok("9 quita las series del registro borrado",q("SELECT COUNT(*) c FROM sets WHERE exercise_id='free_press_libre'")[0].c===4);
  ok("9 quita el récord asociado",q("SELECT COUNT(*) c FROM personal_records WHERE exercise_id='free_press_libre'")[0].c>=1);
  ok("9 volumen del entreno recalculado = 1440",q("SELECT total_volume_kg v FROM workouts WHERE id=?",[b.workoutId])[0].v===1440);
  ok("9 borrado lógico (no desaparece la fila)",q("SELECT deleted_at d FROM free_activities WHERE id=?",[c.id])[0].d!==null);
  ok("9 el borrado se encola para sincronizar",q("SELECT COUNT(*) c FROM sync_queue WHERE table_name='free_activities'")[0].c===queueBefore+1);
  ok("9 ya no aparece en recientes",!(await repo.listRecent(50)).some(r=>r.id===c.id));
  await repo.deleteFreeActivity(a.id);
  ok("9 borrar actividad de tiempo: XP libre baja",(await statsQ.loadFreeStatRows()).length===1);

  // 9b) Récords REALES (mejoras), no la primera serie de cada ejercicio
  const prq = load("src/modules/avatar/prQuery.ts");
  ok("9b al empezar no hay mejoras (la 1.ª marca de 'Press libre' no cuenta)", (await prq.loadPRs(0)).length === 0, await prq.loadPRs(0));
  await repo.saveFreeActivity({ name: "Remo libre", metric: "strength", sets: 3, reps: 10, weightKg: 40, effort: "moderado" });
  ok("9b la primera marca de un ejercicio nuevo NO cuenta", (await prq.loadPRs(0)).length === 0);
  await repo.saveFreeActivity({ name: "Remo libre", metric: "strength", sets: 3, reps: 10, weightKg: 45, effort: "intenso" });
  const pr1 = await prq.loadPRs(0);
  ok("9b al superar su marca sí cuenta (aunque caiga en el mismo milisegundo)", pr1.length === 1 && pr1[0].name === "Remo libre" && pr1[0].value > 0 && pr1[0].achieved_at > 0, pr1);
  await repo.saveFreeActivity({ name: "Peso muerto libre", metric: "strength", sets: 3, reps: 5, weightKg: 80, effort: "moderado" });
  ok("9b otro ejercicio nuevo tampoco suma", (await prq.loadPRs(0)).length === 1);
  await repo.saveFreeActivity({ name: "Peso muerto libre", metric: "strength", sets: 3, reps: 5, weightKg: 90, effort: "intenso" });
  const pr2 = await prq.loadPRs(0);
  ok("9b dos ejercicios con mejora = 2 récords reales", pr2.length === 2 && pr2.map((r) => r.name).sort().join() === "Peso muerto libre,Remo libre", pr2.map((r) => r.name));
  await repo.saveFreeActivity({ name: "Remo libre", metric: "strength", sets: 3, reps: 10, weightKg: 45, effort: "moderado" });
  ok("9b repetir el mismo peso NO es un récord nuevo", (await prq.loadPRs(0)).length === 2);
  ok("9b una ventana futura no devuelve nada", (await prq.loadPRs(Date.now() + 5 * 86400000)).length === 0);
  ok("9b la ventana 'hasta' excluye lo posterior", (await prq.loadPRs(0, 1000)).length === 0);
  ok("9b startOfDayMs es el inicio del día local", (() => { const d = new Date(prq.startOfDayMs("2026-12-05")); return d.getHours() === 0 && d.getDate() === 5 && d.getMonth() === 11; })());

  // 10) Integridad
  ok("10 sin violaciones de claves foráneas",q("PRAGMA foreign_key_check").length===0);
  console.log(`\n${pass} comprobaciones OK, ${fail} fallaron`);
  process.exit(fail?1:0);
})().catch(e=>{console.log("ERROR DE EJECUCIÓN:",e&&e.stack||e);process.exit(2)});
