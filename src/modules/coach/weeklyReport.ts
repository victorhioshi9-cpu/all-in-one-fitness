/**
 * weeklyReport.ts
 * ----------------------------------------------------------------------------
 * Interpreta tu semana: puntaje, logros, qué mejorar y relaciones entre tus datos
 * (por ejemplo sueño vs. comida). Módulo PURO: recibe los datos ya leídos.
 */
export interface DayData {
  day: string;               // YYYY-MM-DD
  dow: number;               // 0=domingo … 6=sábado
  kcal: number | null;       // null = sin registrar
  protein: number | null;
  waterMl: number;
  steps: number | null;
  sleepH: number | null;
}

export interface WeeklyData {
  days: DayData[];           // 7 días, del más antiguo al más reciente
  workouts: { count: number; sets: number; volumeKg: number };
  prs: number;
  targets: { kcal: number; protein: number; steps: number; waterMl: number; sleepH: number; trainingDays: number };
  weightChangeKg: number | null;   // tendencia semanal (kg/semana) o null
}

export interface ScorePart { label: string; value: number; detail: string }
export interface WeeklyReport {
  score: number;
  scoreLabel: string;
  parts: ScorePart[];
  wins: string[];
  improve: string[];
  insights: string[];
  stats: { avgKcal: number | null; avgProtein: number | null; avgSteps: number | null; avgSleep: number | null; avgWaterL: number | null; loggedDays: number; workouts: number };
}

const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const pct = (n: number) => Math.round(n * 100);

export function composeWeeklyReport(d: WeeklyData): WeeklyReport {
  const { targets: T } = d;
  const logged = d.days.filter((x) => x.kcal !== null && x.kcal >= 800);
  const stepsDays = d.days.filter((x) => x.steps !== null);
  const sleepDays = d.days.filter((x) => x.sleepH !== null);

  const avgKcal = avg(logged.map((x) => x.kcal!));
  const avgProtein = avg(logged.filter((x) => x.protein !== null).map((x) => x.protein!));
  const avgSteps = avg(stepsDays.map((x) => x.steps!));
  const avgSleep = avg(sleepDays.map((x) => x.sleepH!));
  const avgWater = avg(d.days.map((x) => x.waterMl));

  // ---------------- Puntaje (cada parte 0-1; se promedian solo las que tienen datos) ----------------
  const parts: Array<ScorePart & { w: number }> = [];
  if (logged.length > 0) {
    const within = logged.filter((x) => Math.abs(x.kcal! - T.kcal) <= T.kcal * 0.1).length / 7;
    const prot = avgProtein !== null ? Math.min(1, avgProtein / T.protein) : 0;
    const v = Math.min(1, within * 0.6 + prot * 0.4 + (logged.length / 7) * 0.0);
    parts.push({ label: "Nutrición", value: v, w: 30, detail: `${logged.length}/7 días registrados · ${Math.round(avgKcal!)} kcal de media` });
  }
  {
    const v = Math.min(1, d.workouts.count / Math.max(1, T.trainingDays));
    parts.push({ label: "Entrenamiento", value: v, w: 25, detail: `${d.workouts.count} de ${T.trainingDays} sesiones` });
  }
  if (avgSleep !== null) {
    const v = Math.min(1, avgSleep / T.sleepH);
    parts.push({ label: "Sueño", value: v, w: 20, detail: `${avgSleep.toFixed(1)} h de media` });
  }
  if (avgSteps !== null) {
    const v = Math.min(1, avgSteps / T.steps);
    parts.push({ label: "Actividad", value: v, w: 15, detail: `${Math.round(avgSteps).toLocaleString()} pasos de media` });
  }
  {
    const v = Math.min(1, (avgWater ?? 0) / T.waterMl);
    parts.push({ label: "Hidratación", value: v, w: 10, detail: `${((avgWater ?? 0) / 1000).toFixed(1)} L de media` });
  }
  const wSum = parts.reduce((a, p) => a + p.w, 0);
  const score = Math.round((parts.reduce((a, p) => a + p.value * p.w, 0) / wSum) * 100);
  const scoreLabel = score >= 85 ? "Semana excelente" : score >= 70 ? "Buena semana" : score >= 50 ? "Semana irregular" : "Semana floja";

  const wins: string[] = [];
  const improve: string[] = [];
  const insights: string[] = [];

  // ---------------- Logros / mejoras ----------------
  if (d.workouts.count >= T.trainingDays) wins.push(`Cumpliste tus ${T.trainingDays} sesiones de entrenamiento (${d.workouts.sets} series).`);
  else if (d.workouts.count > 0) improve.push(`Entrenaste ${d.workouts.count} de ${T.trainingDays} días planeados. Agenda las sesiones que faltan.`);
  else improve.push("No registraste entrenos esta semana. Una sesión corta ya cuenta.");
  if (d.prs > 0) wins.push(`${d.prs} récord${d.prs === 1 ? "" : "s"} personal${d.prs === 1 ? "" : "es"} 🏆`);

  if (logged.length >= 6) wins.push(`Registraste tus comidas ${logged.length} de 7 días: así el coach puede afinar tus calorías.`);
  else improve.push(`Registraste comida ${logged.length} de 7 días. Con 10+ días en dos semanas el ajuste de calorías es mucho más preciso.`);

  if (avgProtein !== null) {
    if (avgProtein >= T.protein * 0.95) wins.push(`Proteína en objetivo (${Math.round(avgProtein)} g/día).`);
    else improve.push(`Te faltan ~${Math.round(T.protein - avgProtein)} g de proteína al día (promedio ${Math.round(avgProtein)} g de ${T.protein} g).`);
  }
  if (avgKcal !== null) {
    const diff = (avgKcal - T.kcal) / T.kcal;
    if (Math.abs(diff) <= 0.07) wins.push(`Calorías muy cerca del objetivo (${Math.round(avgKcal)} de ${T.kcal} kcal).`);
    else improve.push(`Promedio de ${Math.round(avgKcal)} kcal: ${pct(Math.abs(diff))}% ${diff > 0 ? "por encima" : "por debajo"} de tu objetivo de ${T.kcal}.`);
  }
  if (avgSleep !== null) {
    if (avgSleep >= T.sleepH) wins.push(`Dormiste ${avgSleep.toFixed(1)} h de media: buena recuperación.`);
    else improve.push(`Dormiste ${avgSleep.toFixed(1)} h de media (meta ${T.sleepH} h). El sueño es donde más se gana músculo y se controla el hambre.`);
  }
  if (avgSteps !== null && avgSteps >= T.steps) wins.push(`${Math.round(avgSteps).toLocaleString()} pasos de media: objetivo de actividad cumplido.`);
  else if (avgSteps !== null) improve.push(`Pasos de media: ${Math.round(avgSteps).toLocaleString()} (meta ${T.steps.toLocaleString()}).`);
  if ((avgWater ?? 0) < T.waterMl * 0.7) improve.push(`Agua baja: ${((avgWater ?? 0) / 1000).toFixed(1)} L de media (meta ${(T.waterMl / 1000).toFixed(1)} L).`);

  // ---------------- Relaciones entre tus datos ----------------
  // Sueño corto → ¿comes distinto al día siguiente?
  const pairs: Array<{ sleep: number; kcal: number }> = [];
  for (const x of d.days) if (x.sleepH !== null && x.kcal !== null && x.kcal >= 800) pairs.push({ sleep: x.sleepH, kcal: x.kcal });
  const short = pairs.filter((p) => p.sleep < 6.5), ok = pairs.filter((p) => p.sleep >= 6.5);
  if (short.length >= 2 && ok.length >= 2) {
    const a = avg(short.map((p) => p.kcal))!, b = avg(ok.map((p) => p.kcal))!;
    if (Math.abs(a - b) / b > 0.1) insights.push(`Los días con poco sueño (<6,5 h) comiste unas ${Math.round(Math.abs(a - b))} kcal ${a > b ? "más" : "menos"} que el resto. ${a > b ? "Dormir poco sube el apetito." : ""}`.trim());
  }
  // Fin de semana vs entre semana
  const wk = logged.filter((x) => x.dow >= 1 && x.dow <= 5), we = logged.filter((x) => x.dow === 0 || x.dow === 6);
  if (wk.length >= 3 && we.length >= 1) {
    const a = avg(we.map((x) => x.kcal!))!, b = avg(wk.map((x) => x.kcal!))!;
    if ((a - b) / b > 0.15) insights.push(`Los fines de semana comes ~${Math.round(a - b)} kcal más que entre semana: ahí se te va el déficit.`);
    else if ((b - a) / b > 0.15) insights.push(`Los fines de semana comes ~${Math.round(b - a)} kcal menos que entre semana.`);
  }
  // Días de entreno vs pasos no hace falta; consistencia de pasos
  const lowSteps = stepsDays.filter((x) => x.steps! < T.steps * 0.5).length;
  if (stepsDays.length >= 5 && lowSteps >= 3) insights.push(`${lowSteps} días con menos de la mitad de tu meta de pasos: sumar caminatas cortas es lo más fácil.`);
  // Tendencia de peso
  if (d.weightChangeKg !== null) insights.push(`Tu peso se mueve ${d.weightChangeKg > 0 ? "+" : ""}${d.weightChangeKg.toFixed(2)} kg por semana (tendencia, sin el ruido diario).`);
  if (insights.length === 0) insights.push("Todavía hay pocos datos cruzados. Con más días de comida, sueño y entreno aparecen patrones útiles.");

  return {
    score, scoreLabel,
    parts: parts.map(({ label, value, detail }) => ({ label, value, detail })),
    wins, improve, insights,
    stats: { avgKcal, avgProtein, avgSteps, avgSleep, avgWaterL: avgWater !== null ? avgWater / 1000 : null, loggedDays: logged.length, workouts: d.workouts.count }
  };
}
