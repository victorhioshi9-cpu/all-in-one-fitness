/**
 * parseFreeText.ts - Entiende frases en español y pre-llena los campos (lógica pura, sin imports).
 *
 *   "4 series de 12 reps con 30 kg en press libre"  → fuerza: 4×12 · 30 kg · "Press libre"
 *   "30 min de bici estacionaria"                   → duración: 30 min · "Bici estacionaria"
 *   "corrí 5 km en 28 minutos"                      → distancia: 5 km · 28 min · "Correr"
 *   "5 rondas de boxeo intenso"                     → rondas: 5 · esfuerzo intenso · "Boxeo"
 *
 * Funciona con reglas (sin internet ni IA): reconoce números con unidades y deja el
 * resto como nombre. Si algo no se entiende, el campo queda vacío para que el usuario
 * lo confirme en un toque. Solo entiende cifras (no "diez series").
 */
import type { FreeAttribute, FreeEffort, FreeMetric } from "./types";

export interface ParsedFree {
  name: string;
  metric: FreeMetric | null;
  minutes: number | null;
  distanceKm: number | null;
  rounds: number | null;
  sets: number | null;
  reps: number | null;
  weightKg: number | null;
  effort: FreeEffort | null;
  rpe: number | null;
  attribute: FreeAttribute | null;
  /** Cuántos datos numéricos/de esfuerzo se reconocieron (0 = no se entendió nada). */
  found: number;
}

const num = (s: string): number => parseFloat(s.replace(",", "."));

/** Minúsculas sin acentos, conservando la longitud 1:1 para poder cortar el texto original. */
function plainOf(s: string): string {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    let p = c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (p.length !== 1) p = c;
    out += p;
  }
  return out;
}

const STOP_EDGE = new Set([
  "de", "del", "en", "con", "a", "y", "e", "la", "el", "los", "las", "un", "una", "unos", "unas",
  "por", "durante", "hice", "hizo", "hecho", "realice", "realizo", "hacer", "mi", "al", "fue", "fueron"
]);

const VERB_TO_ACTIVITY: Record<string, string> = {
  corri: "Correr", corrimos: "Correr", corro: "Correr",
  camine: "Caminar", caminamos: "Caminar", camino: "Caminar",
  nade: "Natación", nadamos: "Natación", nado: "Natación",
  pedalee: "Bicicleta", pedaleamos: "Bicicleta",
  trote: "Trotar", trotamos: "Trotar",
  entrene: "Entrenamiento", entrenamos: "Entrenamiento",
  salte: "Saltar la cuerda", boxee: "Boxeo", patine: "Patinaje",
  baile: "Baile", escale: "Escalada", rame: "Remo"
};

const UNIT_WORDS = new Set([
  "min", "mins", "minuto", "minutos", "km", "kms", "kg", "kgs", "kilo", "kilos", "h", "hr", "hrs", "hora", "horas",
  "serie", "series", "rep", "reps", "repeticion", "repeticiones", "ronda", "rondas", "round", "rounds",
  "m", "mts", "metro", "metros", "milla", "millas", "lb", "lbs", "libra", "libras"
]);

export function parseFreeText(input: string): ParsedFree {
  const orig0 = (input ?? "").replace(/\s+/g, " ");
  let orig = orig0;
  let plain = plainOf(orig0);
  let found = 0;

  const out: ParsedFree = {
    name: "", metric: null, minutes: null, distanceKm: null, rounds: null, sets: null,
    reps: null, weightKg: null, effort: null, rpe: null, attribute: null, found: 0
  };

  /** Busca la primera coincidencia y la "borra" (espacios) para que no ensucie el nombre. */
  const take = (re: RegExp): RegExpExecArray | null => {
    const m = re.exec(plain);
    if (!m) return null;
    const blank = " ".repeat(m[0].length);
    plain = plain.slice(0, m.index) + blank + plain.slice(m.index + m[0].length);
    orig = orig.slice(0, m.index) + blank + orig.slice(m.index + m[0].length);
    return m;
  };

  // --- RPE ---
  let m = take(/\brpe\s*[:=]?\s*(\d+(?:[.,]\d+)?)/);
  if (m) { const r = num(m[1]); if (r >= 1 && r <= 10) { out.rpe = r; found++; } }

  // --- series × repeticiones ---
  m = take(/\b(\d{1,3})\s*[x×]\s*(\d{1,4})\b/);
  if (m) { out.sets = parseInt(m[1], 10); out.reps = parseInt(m[2], 10); found += 2; }
  if (out.sets === null) {
    m = take(/\b(\d{1,3})\s*(?:series?|sets?)\s*(?:de|x|×|con)?\s*(\d{1,4})(?:\s*(?:repeticiones?|reps?|rep))?\b/);
    if (m) { out.sets = parseInt(m[1], 10); out.reps = parseInt(m[2], 10); found += 2; }
  }
  if (out.sets === null) {
    m = take(/\b(\d{1,3})\s*(?:series?|sets?)\b/);
    if (m) { out.sets = parseInt(m[1], 10); found++; }
  }
  if (out.reps === null) {
    m = take(/\b(\d{1,4})\s*(?:repeticiones?|reps?|rep)\b/);
    if (m) { out.reps = parseInt(m[1], 10); found++; }
  }

  // --- peso ---
  m = take(/(?:\bcon\s+)?\b(\d+(?:[.,]\d+)?)\s*(kg|kgs|kilos?|kilogramos?|lbs?|libras?)\b/);
  if (m) {
    const v = num(m[1]);
    out.weightKg = /^(lb|libra)/.test(m[2]) ? Math.round(v * 0.4536 * 10) / 10 : v;
    found++;
  }

  // --- tiempo ---
  let minutes: number | null = null;
  m = take(/\b(?:(\d+|una|un)\s+)?hora\s+y\s+media\b/);
  if (m) { const h = m[1] && /^\d+$/.test(m[1]) ? parseInt(m[1], 10) : 1; minutes = h * 60 + 30; }
  if (minutes === null) { m = take(/\bmedia\s+hora\b/); if (m) minutes = 30; }
  if (minutes === null) { m = take(/\b(?:una|un)\s+hora\b/); if (m) minutes = 60; }
  if (minutes === null) {
    m = take(/\b(\d+(?:[.,]\d+)?)\s*(?:h|hr|hrs|horas?)(?![a-z])(?:\s*(?:y\s*)?(\d{1,2})\s*(?:min|mins|minutos?|m)?(?![a-z]))?/);
    if (m) minutes = Math.round(num(m[1]) * 60 + (m[2] ? parseInt(m[2], 10) : 0));
  }
  if (minutes === null) {
    m = take(/\b(\d+(?:[.,]\d+)?)\s*(?:min|mins|minutos?)\b/);
    if (m) minutes = num(m[1]);
  }
  if (minutes === null) { m = take(/\b(\d{1,3})\s*'/); if (m) minutes = parseInt(m[1], 10); }
  if (minutes !== null && minutes > 0) { out.minutes = minutes; found++; }

  // --- distancia ---
  m = take(/\b(\d+(?:[.,]\d+)?)\s*(?:km|kms|kilometros?)\b/);
  if (m) { out.distanceKm = num(m[1]); found++; }
  if (out.distanceKm === null) {
    m = take(/\b(\d+(?:[.,]\d+)?)\s*(?:millas?|mi)\b/);
    if (m) { out.distanceKm = Math.round(num(m[1]) * 1.609 * 100) / 100; found++; }
  }
  if (out.distanceKm === null) {
    m = take(/\b(\d+(?:[.,]\d+)?)\s*(?:m|mts|metros?)\b/);
    if (m) { out.distanceKm = Math.round(num(m[1])) / 1000; found++; }
  }

  // --- rondas ---
  m = take(/\b(\d{1,3})\s*(?:rondas?|rounds?|vueltas?)\b/);
  if (m) { out.rounds = parseInt(m[1], 10); found++; }

  // --- esfuerzo (palabras) ---
  const eff = (re: RegExp, e: FreeEffort) => { if (!out.effort && take(re)) { out.effort = e; found++; } };
  eff(/\b(?:suave|ligero|ligera|facil|liviano|liviana)\b/, "suave");
  eff(/\b(?:intenso|intensa|duro|dura|pesado|pesada|a\s+tope|fuerte|exigente)\b/, "intenso");
  eff(/\b(?:moderado|moderada|normal|medio|media)\b/, "moderado");
  if (out.rpe !== null && !out.effort) out.effort = out.rpe >= 8 ? "intenso" : out.rpe >= 5 ? "moderado" : "suave";

  // --- "20 flexiones": número suelto + palabra → repeticiones ---
  if (out.reps === null && out.sets === null && out.minutes === null && out.distanceKm === null && out.rounds === null) {
    const b = /(\d{1,4})\s+([a-z]{3,})/.exec(plain);
    if (b && !UNIT_WORDS.has(b[2])) {
      out.reps = parseInt(b[1], 10); out.sets = 1; found += 1;
      const blank = " ".repeat(b[1].length + 1);
      const at = b.index;
      plain = plain.slice(0, at) + blank + plain.slice(at + blank.length);
      orig = orig.slice(0, at) + blank + orig.slice(at + blank.length);
    }
  }

  // --- nombre: lo que queda, sin conectores en los bordes ---
  const cleaned = orig.replace(/[,.;:()¡!¿?"]/g, " ").replace(/\s+/g, " ").trim();
  let tokens = cleaned ? cleaned.split(" ") : [];
  const isStop = (t: string) => STOP_EDGE.has(plainOf(t));
  while (tokens.length && isStop(tokens[0])) tokens.shift();
  while (tokens.length && isStop(tokens[tokens.length - 1])) tokens.pop();
  if (tokens.length) {
    const v = VERB_TO_ACTIVITY[plainOf(tokens[0])];
    if (v) tokens[0] = v;
  }
  let name = tokens.join(" ").trim();
  if (name) name = name.charAt(0).toUpperCase() + name.slice(1);
  out.name = name;

  // --- tipo de registro ---
  if (out.sets !== null || out.reps !== null) {
    out.metric = "strength";
    if (out.sets === null) out.sets = 1;
  } else if (out.distanceKm !== null) out.metric = "distance";
  else if (out.rounds !== null) out.metric = "rounds";
  else if (out.minutes !== null) out.metric = "duration";

  // --- atributo ---
  if (out.metric === "strength") out.attribute = "fuerza";
  else if (out.metric !== null) {
    out.attribute = /yoga|estir|movilidad|stretch|pilates|flexibilidad/.test(plainOf(name)) ? "movilidad" : "resistencia";
  }

  out.found = found;
  return out;
}
