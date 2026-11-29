/**
 * voiceCommands.ts - Intérprete de comandos de voz en español (PURO: sin audio ni UI).
 * ----------------------------------------------------------------------------
 * Convierte lo que oye el reconocedor ("detente", "empecemos de nuevo", "pon
 * ochenta y dos coma cinco kilos") en una orden tipada. Reglas de diseño:
 *   - Tolerante: sinónimos, sin acentos, muletillas ("oye", "por favor", "coach").
 *   - Seguro: "detente/pausa" se reconoce en cuanto se oye (instant).
 *   - Sin eco: el coach habla; OwnSpeechFilter evita que se obedezca a sí mismo.
 *   - Contextual: "inicia" en descanso = saltar descanso; "siguiente" solo en descanso.
 */

export type VoiceCommand =
  | { type: "start" } | { type: "pause" } | { type: "resume" } | { type: "reset" }
  | { type: "finishSet" } | { type: "skipRest" } | { type: "addRest"; seconds: number }
  | { type: "repeatCount" } | { type: "incr" } | { type: "decr" }
  | { type: "mute" } | { type: "unmute" } | { type: "flip" }
  | { type: "changeExercise" } | { type: "help" }
  | { type: "setWeight"; kg: number } | { type: "setReps"; reps: number }
  | { type: "selectExercise"; id: string };

export interface VoiceContext {
  mode: "menu" | "tracking";
  resting: boolean;
  exercises: { id: string; name: string }[];
}

export interface ParsedCommand { cmd: VoiceCommand; /** Seguro: actuar sin esperar al resultado final. */ instant: boolean }

// ---------------------------------------------------------------------------
export const norm = (s: string): string =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/(\d)[.,](\d)/g, "$1§$2")          // protege decimales (80,5 / 82.5)
    .replace(/[^a-z0-9§\s]/g, " ")               // quita puntuación (incluye el "." de fin de frase)
    .replace(/§/g, ".")
    .replace(/\s+/g, " ").trim();

const FILLERS = new Set(["oye", "hey", "ok", "okay", "coach", "entrenador", "porfa", "pues", "bueno", "ahora", "ya", "por", "favor", "me", "puedes", "podrias", "quiero", "que", "a", "ver"]);
const STOP = new Set(["de", "con", "en", "al", "la", "el", "los", "las", "a", "y", "un", "una"]);

// ---------------------------------------------------------------------------
// Números en español ("ochenta y dos coma cinco" -> 82.5)
// ---------------------------------------------------------------------------
const UNITS: Record<string, number> = {
  cero: 0, uno: 1, un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18,
  diecinueve: 19, veinte: 20, veintiuno: 21, veintiun: 21, veintidos: 22, veintitres: 23, veinticuatro: 24,
  veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29
};
const TENS: Record<string, number> = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
const HUND: Record<string, number> = { cien: 100, ciento: 100, doscientos: 200, trescientos: 300 };

function parseWordNumber(tokens: string[], i: number): { value: number; next: number } | null {
  let j = i, total = 0, got = false;
  if (tokens[j] in HUND) { total += HUND[tokens[j]]; j++; got = true; }
  if (tokens[j] in TENS) {
    total += TENS[tokens[j]]; j++; got = true;
    if (tokens[j] === "y" && tokens[j + 1] in UNITS && UNITS[tokens[j + 1]] > 0 && UNITS[tokens[j + 1]] < 10) { total += UNITS[tokens[j + 1]]; j += 2; }
  } else if (tokens[j] in UNITS) { total += UNITS[tokens[j]]; j++; got = true; }
  if (!got) return null;
  // decimales: "coma cinco", "punto cinco", "y medio"
  if ((tokens[j] === "coma" || tokens[j] === "punto") && tokens[j + 1] in UNITS && UNITS[tokens[j + 1]] < 10) { total += UNITS[tokens[j + 1]] / 10; j += 2; }
  else if (tokens[j] === "y" && tokens[j + 1] === "medio") { total += 0.5; j += 2; }
  else if (tokens[j] === "medio") { total += 0.5; j += 1; }
  return { value: total, next: j };
}

/** Primer número del texto (dígitos o palabras). */
export function extractNumber(n: string): number | null {
  const m = n.match(/(\d+(?:\.\d+)?)/);
  if (m) return parseFloat(m[1]);
  const t = n.split(" ");
  for (let i = 0; i < t.length; i++) { const r = parseWordNumber(t, i); if (r) return r.value; }
  return null;
}

// ---------------------------------------------------------------------------
// Ejercicios por nombre
// ---------------------------------------------------------------------------
const stem = (t: string) => (t.length > 4 ? t.replace(/(es|s)$/, "") : t);
const toks = (s: string) => norm(s).split(" ").filter((t) => t && !STOP.has(t)).map(stem);

const ALIASES: Record<string, string> = {
  "banca": "bench_press", "press banca": "bench_press", "pecho plano": "bench_press",
  "militar": "shoulder_press", "curl biceps": "bicep_curl", "biceps": "bicep_curl",
  "fondos": "tricep_dips", "jalon": "lat_pulldown", "dominada": "pull_up", "plancha": "plank",
  "sentadilla": "squat", "flexion": "push_up", "zancada": "lunge", "remo": "row", "prensa": "leg_press"
};

export function matchExercise(n: string, exercises: { id: string; name: string }[]): string | null {
  const u = new Set(toks(n).filter((t) => !["empezar", "empieza", "iniciar", "inicia", "hacer", "vamos", "toca", "ejercicio", "cambia", "pon", "poner", "comenzar", "comienza", "empecemos"].includes(stem(t))));
  if (u.size === 0) return null;
  const key = Array.from(u).join(" ");
  if (ALIASES[key] && exercises.some((e) => e.id === ALIASES[key])) return ALIASES[key];
  let best: { id: string; score: number; size: number } | null = null;
  for (const ex of exercises) {
    const nt = Array.from(new Set(toks(ex.name)));
    if (nt.length === 0) continue;
    const hit = nt.filter((t) => u.has(t)).length;
    const score = hit / nt.length;
    const need = nt.length <= 2 ? 1 : 0.67;
    if (u.size > nt.length + 1) continue;          // demasiadas palabras extra: no es una orden
    if (score >= need && (!best || score > best.score || (score === best.score && nt.length > best.size))) best = { id: ex.id, score, size: nt.length };
  }
  return best ? best.id : null;
}

// ---------------------------------------------------------------------------
// Intérprete
// ---------------------------------------------------------------------------
const has = (n: string, re: RegExp) => re.test(n);

export function parseCommand(raw: string, ctx: VoiceContext): ParsedCommand | null {
  let n = norm(raw);
  if (!n) return null;
  n = n.split(" ").filter((t) => !FILLERS.has(t) || /^(a|ya|por|que|me|ver)$/.test(t) === false).join(" ") || n;
  const words = n.split(" ").length;
  if (words > 9) return null;                                   // frases largas no son órdenes

  // 1) ayuda / voz
  if (has(n, /\b(ayuda|comandos|que puedo decir)\b/)) return ok({ type: "help" });
  if (has(n, /\b(activa|enciende|prende|pon)( la)? voz\b|\bcon voz\b|\bhabla\b/)) return ok({ type: "unmute" });
  if (has(n, /\b(silencio|callate|silencia|sin voz|desactiva( la)? voz|apaga( la)? voz)\b/)) return ok({ type: "mute" });

  // 2) reiniciar la serie (antes que "empezar")
  if (has(n, /\b(de nuevo|otra vez|reinicia|reiniciar|reinicio|desde cero|de cero)\b/) || has(n, /\bborra( la)? serie\b/)) return ok({ type: "reset" });

  // 3) pausa (instantánea) y continuar
  if (has(n, /\b(detente|detener|deten|pausa|pausar|stop)\b/) || (words <= 3 && has(n, /\b(para|parar|alto|espera|quieto)\b/))) return ok({ type: "pause" }, true);
  if (has(n, /\b(continua|continuar|sigue|seguir|reanuda|reanudar|retoma)\b/) && !ctx.resting) return ok({ type: "resume" });

  // 4) números: peso / repeticiones
  const num = extractNumber(n);
  if (num !== null) {
    if (has(n, /\b(repeticiones|repes|reps|veces)\b/)) return num >= 1 && num <= 50 ? ok({ type: "setReps", reps: Math.round(num) }) : null;
    if (has(n, /\b(kilos?|kg|peso|carga)\b/) && !has(n, /\bpeso muerto\b/)) return num >= 0 && num <= 400 ? ok({ type: "setWeight", kg: num }) : null;
  }

  // 5) cambiar ejercicio / elegir por nombre
  if (has(n, /\b(cambiar ejercicio|cambia( de)? ejercicio|otro ejercicio|menu|lista de ejercicios)\b/)) return ok({ type: "changeExercise" });
  const verb = has(n, /\b(empezar|empieza|empecemos|iniciar|inicia|hacer|vamos|toca|comenzar|comienza|cambia|pon|poner)\b/);
  if (ctx.mode === "menu" || verb) {
    const id = matchExercise(n, ctx.exercises);
    if (id) return ok({ type: "selectExercise", id });
  }

  // 6) utilidades
  if (has(n, /\b(voltea|voltear|gira|girar|otra camara|cambia( la)? camara|cambiar camara|camara frontal|camara trasera)\b/)) return ok({ type: "flip" });
  if (has(n, /\b(cuantas|cuantos|cuanto)\b/)) return ok({ type: "repeatCount" });
  if (has(n, /\b(suma|sumar|anade|anadir|agrega|agregar|mas una|una mas)\b/)) return ok({ type: "incr" });
  if (has(n, /\b(resta|restar|quita|quitar|menos una|una menos)\b/)) return ok({ type: "decr" });

  // 7) descanso
  if (ctx.resting) {
    if (has(n, /\b(mas tiempo|mas descanso|segundos mas|minuto mas)\b/)) {
      const v = has(n, /\bminuto\b/) ? 60 : (num !== null && num > 0 && num <= 180 ? num : 30);
      return ok({ type: "addRest", seconds: Math.round(v) });
    }
    if (has(n, /\b(salta|saltar|omite|omitir|siguiente|inicia|iniciar|empieza|empezar|empecemos|comienza|terminar descanso|listo)\b/)) return ok({ type: "skipRest" });
    return null;
  }

  // 8) iniciar / terminar serie
  if (ctx.mode === "tracking") {
    if (has(n, /\b(termine|terminar|termino|acabe|acabar|acabo|descanso|descansar|descansa|siguiente serie|serie terminada)\b/)) return ok({ type: "finishSet" });
    if (has(n, /\b(inicia|iniciar|inicio|empieza|empezar|empecemos|empezamos|comienza|comenzar|comencemos|arranca|arrancar|contar|contador)\b/)) return ok({ type: "start" });
  }
  return null;
}

const ok = (cmd: VoiceCommand, instant = false): ParsedCommand => ({ cmd, instant });

/** Texto corto para mostrar lo entendido. */
export function describeCommand(c: VoiceCommand, exercises: { id: string; name: string }[] = []): string {
  switch (c.type) {
    case "start": return "Iniciar contador";
    case "pause": return "Pausar";
    case "resume": return "Continuar";
    case "reset": return "Empezar de nuevo";
    case "finishSet": return "Terminar serie";
    case "skipRest": return "Saltar descanso";
    case "addRest": return `+${c.seconds} s de descanso`;
    case "repeatCount": return "Cuántas llevo";
    case "incr": return "+1 repetición";
    case "decr": return "−1 repetición";
    case "mute": return "Silenciar voz";
    case "unmute": return "Activar voz";
    case "flip": return "Cambiar cámara";
    case "changeExercise": return "Cambiar ejercicio";
    case "help": return "Ayuda";
    case "setWeight": return `Peso ${c.kg} kg`;
    case "setReps": return `Objetivo ${c.reps} reps`;
    case "selectExercise": return exercises.find((e) => e.id === c.id)?.name ?? c.id;
  }
}

// ---------------------------------------------------------------------------
// Anti-eco: el coach no debe obedecerse a sí mismo
// ---------------------------------------------------------------------------
export const estimateSpeechMs = (text: string): number => 600 + norm(text).split(" ").length * 360;

export class OwnSpeechFilter {
  private spoken: { toks: Set<string>; at: number; until: number }[] = [];
  note(text: string, now: number) {
    this.spoken = this.spoken.filter((s) => now - s.at < 8000);
    this.spoken.push({ toks: new Set(norm(text).split(" ").filter(Boolean)), at: now, until: now + estimateSpeechMs(text) + 500 });
  }
  /** ¿Lo que se oyó es (parte de) lo que acaba de decir el coach? */
  isEcho(heard: string, now: number): boolean {
    const h = norm(heard).split(" ").filter(Boolean);
    if (h.length === 0) return true;
    return this.spoken.some((s) => now - s.at < 8000 && h.every((t) => s.toks.has(t)));
  }
  /** ¿Está hablando el coach ahora mismo? */
  speaking(now: number): boolean { return this.spoken.some((s) => now < s.until); }
}
