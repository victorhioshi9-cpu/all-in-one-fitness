/** Prueba del resumen de entreno con SQLite real (Node 22+). Uso: npm run test:summary */
const Module=require("module"),fs=require("fs"),path=require("path");
const ts=require("typescript");const {DatabaseSync}=require("node:sqlite");
const ROOT=path.resolve(__dirname,"..");
require.extensions[".ts"]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,f);
const sql=new DatabaseSync(":memory:");
for(const f of ["schema.sql","schema_phase3.sql"]) sql.exec(fs.readFileSync(path.join(ROOT,"src/modules/persistence",f),"utf8"));
const db={__sql:sql};
const orig=Module._load;
Module._load=function(r,p,m){ if(r==="@/modules/persistence/db") return {openDatabase:async()=>db,queryAsync:async(d,q,a=[])=>d.__sql.prepare(q).all(...a),execAsync:async(d,q,a=[])=>{d.__sql.prepare(q).run(...a)}}; return orig.call(this,r,p,m)};
const {getActiveWorkoutSummary,finishActiveWorkout}=require(path.join(ROOT,"src/modules/entrenos/workoutSummary.ts"));
let fails=0;const ck=(n,c,e="")=>{console.log(c?"OK  ":"FAIL",n,c?"":e);if(!c)fails++};
(async()=>{
 const T=1_700_000_000_000;
 sql.exec(`INSERT INTO exercises(id,name,category,created_at,updated_at) VALUES('squat','Sentadilla','free_weight',1,1),('push_up','Flexiones','calisthenic',1,1);
  INSERT INTO workouts(id,name,started_at,ended_at,duration_sec,total_volume_kg,status,created_at,updated_at) VALUES('w0','Entreno 1',${T-86400000},${T-86400000+3000000},3000,4000,'completed',1,1);
  INSERT INTO sets(id,workout_id,exercise_id,set_index,weight_kg,reps,est_1rm_kg,volume_kg,created_at,updated_at) VALUES('s0','w0','squat',1,80,10,107,800,${T-86400000+60000},1);
  INSERT INTO workouts(id,name,started_at,total_volume_kg,status,created_at,updated_at) VALUES('w1','Entreno 30/11',${T},0,'in_progress',${T},${T});`);
 ck("sin series => null", (await getActiveWorkoutSummary())===null);
 sql.exec(`INSERT INTO sets(id,workout_id,exercise_id,set_index,weight_kg,reps,est_1rm_kg,volume_kg,created_at,updated_at) VALUES
  ('a1','w1','squat',1,100,5,117,500,${T+600000},1),('a2','w1','squat',2,100,5,117,500,${T+1200000},1),('a3','w1','push_up',1,0,20,0,1300,${T+1800000},1);
  INSERT INTO personal_records(id,exercise_id,record_type,value,achieved_at,set_id) VALUES('p1','squat','1rm',116.7,${T+600000},'a1');
  INSERT INTO personal_records(id,exercise_id,record_type,value,achieved_at,set_id) VALUES('p2','push_up','1rm',20,${T+1800000},'a3');`);
 const s=await getActiveWorkoutSummary();
 ck("resumen: series y reps", s.totalSets===3&&s.totalReps===30, JSON.stringify(s));
 ck("resumen: volumen total", s.totalVolumeKg===2300, String(s.totalVolumeKg));
 ck("resumen: duración hasta la última serie", s.durationSec===1800, String(s.durationSec));
 ck("resumen: 2 ejercicios en orden", s.exercises.map(e=>e.exerciseId).join()==="squat,push_up");
 ck("récord solo si había historial (sentadilla sí, flexiones no)", s.prs.length===1&&s.prs[0].exerciseId==="squat", JSON.stringify(s.prs));
 ck("compara con el entreno anterior", s.previous&&s.previous.volumeKg===4000);
 let closed=false; const f=await finishActiveWorkout(()=>{closed=true});
 const w=sql.prepare("select status,ended_at,duration_sec,total_volume_kg from workouts where id='w1'").get();
 ck("cierra el entreno", w.status==="completed"&&w.duration_sec===1800&&w.total_volume_kg===2300, JSON.stringify(w));
 ck("llama onClosed", closed===true);
 ck("ya no hay entreno activo", (await getActiveWorkoutSummary())===null);
 const q=sql.prepare("select count(*) c from sync_queue where table_name='workouts' and synced_at is null").get().c;
 ck("el cierre se encola para la nube (trigger UPDATE)", q>=1, String(q));
 console.log(fails?`\n${fails} FALLARON`:"\nTODO OK"); process.exit(fails?1:0);
})();
