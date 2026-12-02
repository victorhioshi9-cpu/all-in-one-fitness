/** Pruebas de los cálculos de medidas corporales. Uso: npm run test:calc (Node 22.6+) */
import { navyBodyFat, bmi, recommendWeight, summarize, waistToHeight, bmiWeightRange } from "../src/modules/measurements/bodyCalc.ts";
const eq=(n:string,a:any,b:any)=>{const okk=JSON.stringify(a)===JSON.stringify(b);console.log(okk?"OK  ":"FAIL",n,okk?"":`got ${JSON.stringify(a)} expected ${JSON.stringify(b)}`)};
// referencia calculada a mano de la fórmula Navy: hombre 180cm cintura 90 cuello 38
const bf = navyBodyFat("male",180,90,38)!;
const ref = 495/(1.0324-0.19077*Math.log10(52)+0.15456*Math.log10(180))-450;
eq("navy hombre", bf, Math.round(ref*10)/10); console.log("   ->",bf,"%");
const bfw = navyBodyFat("female",165,78,32,98)!; console.log("   mujer ->",bfw,"%");
eq("navy cintura<cuello", navyBodyFat("male",180,35,38), null);
eq("navy mujer sin cadera", navyBodyFat("female",165,78,32), null);
eq("bmi", bmi(70,170), 24.2);
eq("rango imc", bmiWeightRange(170), {min:53.5,max:72});
eq("whtr", waistToHeight(85,170), {value:0.5,label:"Elevado"});
const r1=recommendWeight({sex:"male",heightCm:180,weightKg:95,bodyFatPct:bf+10,goal:"lose"}); console.log("   lose:",JSON.stringify(r1));
const r2=recommendWeight({sex:"male",heightCm:180,weightKg:80,bodyFatPct:12,goal:"lose"}); eq("ya delgado no baja", r2.targetWeightKg, 80);
const r3=recommendWeight({sex:"female",heightCm:165,weightKg:60,bodyFatPct:null,goal:"hypertrophy"}); eq("volumen +3", r3.targetWeightKg, 63);
const r4=recommendWeight({sex:"male",heightCm:175,weightKg:90,bodyFatPct:null,goal:"lose"}); eq("lose sin bf usa IMC max", r4.targetWeightKg, 76.5); 
const s=summarize("male",180,{weight_kg:80,waist_cm:90,neck_cm:38}); console.log("   summary",JSON.stringify(s));
