/**
 * mealParser.ts
 * ----------------------------------------------------------------------------
 * Convierte texto libre en español ("hoy comí 250gr de arroz, 150g de papa
 * sancochada, 300gr de verduras, agua 3 litros... en la cena ...") en una lista
 * de alimentos con cantidad, kcal y macros, más el agua tomada.
 *
 * Es 100 % local (sin internet): busca en la base de alimentos de la app.
 * Módulo PURO (sin acceso a SQLite): recibe la lista de alimentos por parámetro,
 * así se puede probar de forma aislada.
 */

export type MealName = "desayuno" | "almuerzo" | "cena" | "snack";

/** Subconjunto de FoodRow que necesita el parser. */
export interface ParserFood {
  id: string;
  name: string;
  serving_unit: "g" | "ml" | "unidad";
  serving_size: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  is_supplement: number;
  is_combo: number;
}

export interface ParsedItem {
  key: string;
  raw: string;
  kind: "food" | "water";
  meal: MealName;
  food: ParserFood | null;
  candidates: ParserFood[];
  /** Cantidad en las unidades de logFood (g/ml, o nº de unidades). */
  amount: number;
  amountLabel: string;
  /** Agua en ml (solo kind="water"). */
  ml: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  /** La cantidad no se dijo y se asumió una porción. */
  estimated: boolean;
  unmatched: boolean;
}

export interface ParseResult {
  items: ParsedItem[];
  totalWaterMl: number;
}

// ---------------------------------------------------------------------------
// Utilidades de texto
// ---------------------------------------------------------------------------
export const norm = (s: string): string =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/(\d),(\d)/g, "$1.$2");

const NUM_WORDS: Record<string, number> = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8,
  nueve: 9, diez: 10, medio: 0.5, media: 0.5
};
const NUM_RE = "(?:\\d+(?:\\.\\d+)?|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|medio|media)";

const STOP = new Set([
  "de", "del", "la", "el", "los", "las", "con", "en", "al", "a", "un", "una", "unos", "unas", "y", "e", "o",
  "hoy", "ayer", "he", "comido", "comi", "tome", "tomado", "bebi", "bebido", "me", "mi", "mis", "sido", "fue",
  "eso", "esto", "etc", "tanto", "tantos", "mas", "otra", "otras", "otros", "cosas", "cosa", "algo", "aprox",
  "aproximadamente", "unos", "como", "comiendo", "cene", "almorce", "desayune", "total", "casi", "son", "fueron",
  "mucho", "poco", "tambien", "ademas", "luego", "despues", "primero", "plato", "platos"
]);

const stem = (t: string): string => (t.length > 4 && t.endsWith("es") ? t.slice(0, -2) : t.length > 3 && t.endsWith("s") ? t.slice(0, -1) : t);
const tokens = (s: string): string[] => norm(s).replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
const contentTokens = (s: string): string[] => tokens(s).filter((t) => !STOP.has(t) && !/^\d/.test(t)).map(stem);

// ---------------------------------------------------------------------------
// Sinónimos y alimentos por defecto
// ---------------------------------------------------------------------------
const ALIASES: Record<string, string> = {
  patata: "papa", platano: "platano", banana: "platano", banano: "platano", guineo: "platano",
  aguacate: "palta", fideo: "pasta", tallarin: "pasta", espagueti: "pasta", spaghetti: "pasta", macarron: "pasta",
  frejol: "frijol", poroto: "frijol", alubia: "frijol", judia: "frijol",
  vegetal: "verdura", hortaliza: "verdura", bistec: "carne", res: "carne", ternera: "carne", cerdo: "carne",
  cacahuate: "mani", cacahuete: "mani", tostada: "pan", sandwich: "pan", jugo: "jugo", gaseosa: "gaseosa",
  refresco: "gaseosa", cafe: "cafe", chaufa: "chaufa", proteina: "whey", batido: "whey"
};

/** palabra clave (ya normalizada/stem) → nombre exacto del alimento por defecto. */
const DEFAULT_FOOD: Record<string, string> = {
  arroz: "Arroz blanco cocido", pollo: "Pechuga de pollo cocida", papa: "Papa sancochada",
  carne: "Carne magra de res cocida", pescado: "Merluza cocida", huevo: "Huevo entero cocido",
  pan: "Pan blanco", verdura: "Verduras mixtas cocidas", ensalada: "Ensalada mixta", leche: "Leche entera",
  yogur: "Yogur griego natural", yogurt: "Yogur griego natural", queso: "Queso fresco", pasta: "Pasta cocida",
  frijol: "Frijoles negros cocidos", lenteja: "Lentejas cocidas", garbanzo: "Garbanzos cocidos",
  camote: "Camote cocido", yuca: "Yuca cocida", platano: "Plátano", manzana: "Manzana", palta: "Palta/aguacate",
  cafe: "Café negro", te: "Té verde", cerveza: "Cerveza", aceite: "Aceite de oliva", mani: "Maní/cacahuate",
  whey: "Whey protein concentrate", creatina: "Creatina monohidrato", atun: "Atún en agua (lata)",
  salmon: "Salmón cocido", quinoa: "Quinoa cocida", avena: "Avena cocida", brocoli: "Brócoli",
  tomate: "Tomate", zanahoria: "Zanahoria cruda", lechuga: "Lechuga", cebolla: "Cebolla cruda",
  choclo: "Choclo cocido", jugo: "Jugo de naranja", gaseosa: "Gaseosa", chaufa: "Arroz chaufa",
  empanada: "Empanada", ceviche: "Ceviche de pescado", fresa: "Fresas", mango: "Mango", papaya: "Papaya",
  nuez: "Nueces", almendra: "Almendras", pavo: "Pechuga de pavo cocida", tofu: "Tofu firme cocido"
};

/** Peso típico (g) de una unidad cuando el alimento está en g pero el usuario dice "2 manzanas". */
const UNIT_GRAMS: Record<string, number> = {
  manzana: 180, platano: 120, papa: 150, camote: 150, tomate: 120, zanahoria: 70, cebolla: 100, palta: 150,
  pan: 40, huevo: 55, yuca: 150, choclo: 200, mango: 250, papaya: 300, pimiento: 120, naranja: 150
};

// ---------------------------------------------------------------------------
// Comidas del día
// ---------------------------------------------------------------------------
const MEAL_KW: Array<[RegExp, MealName]> = [
  [/desayun/, "desayuno"], [/almuerzo|almorce|comida/, "almuerzo"], [/cena|cene/, "cena"],
  [/merienda|snack|colacion|media manana|post ?entreno|pre ?entreno|entreno/, "snack"]
];
const MEAL_ANY = "(?:desayuno|desayune|almuerzo|almorce|cena|cene|merienda|snack|colacion|media manana|post ?entreno|pre ?entreno)";

function mealFromWord(w: string): MealName {
  for (const [re, m] of MEAL_KW) if (re.test(w)) return m;
  return "snack";
}

export function defaultMealByHour(d = new Date()): MealName {
  const h = d.getHours();
  if (h < 11) return "desayuno";
  if (h < 16) return "almuerzo";
  if (h < 19) return "snack";
  return "cena";
}

/** Divide el texto en segmentos {texto, comida}. Soporta "eso fue en el almuerzo" (hacia atrás). */
function segmentByMeal(text: string, fallback: MealName): Array<{ text: string; meal: MealName }> {
  const markers: Array<{ s: number; e: number; meal: MealName; backward: boolean }> = [];
  const backRe = new RegExp(`(?:(?:eso|esto|todo eso|todo esto|lo anterior)\\s+)?(?:fue|fueron|ha sido|es|era|seria)\\s+(?:en|de|para|del)\\s+(?:el|la)?\\s*(${MEAL_ANY})`, "g");
  const fwdRe = new RegExp(`\\b(${MEAL_ANY})\\b`, "g");
  let m: RegExpExecArray | null;
  while ((m = backRe.exec(text))) markers.push({ s: m.index, e: m.index + m[0].length, meal: mealFromWord(m[1]), backward: true });
  while ((m = fwdRe.exec(text))) {
    const inside = markers.some((k) => m!.index >= k.s && m!.index < k.e);
    if (!inside) markers.push({ s: m.index, e: m.index + m[0].length, meal: mealFromWord(m[1]), backward: false });
  }
  markers.sort((a, b) => a.s - b.s);

  const out: Array<{ text: string; meal: MealName }> = [];
  let cursor = 0;
  for (let i = 0; i < markers.length; i++) {
    const k = markers[i];
    if (k.backward) {
      out.push({ text: text.slice(cursor, k.s), meal: k.meal });
      cursor = k.e;
    } else {
      if (k.s > cursor) out.push({ text: text.slice(cursor, k.s), meal: fallback });
      const next = markers[i + 1];
      const end = next ? next.s : text.length;
      out.push({ text: text.slice(k.e, end), meal: k.meal });
      cursor = end;
    }
  }
  if (cursor < text.length) out.push({ text: text.slice(cursor), meal: fallback });
  return out.filter((s) => s.text.trim().length > 0);
}

// ---------------------------------------------------------------------------
// Cantidades
// ---------------------------------------------------------------------------
interface Qty {
  kind: "mass" | "volume" | "household" | "count" | "none";
  value: number;          // g, ml, o nº
  unit?: string;          // para household: vaso, taza...
  rest: string;           // fragmento sin la cantidad
}

const numVal = (w: string): number => (/^\d/.test(w) ? parseFloat(w) : NUM_WORDS[w] ?? 1);

function extractQty(frag: string): Qty {
  // 1) masa/volumen explícitos: 250gr, 1.5 kg, 3 litros, 500ml
  let m = new RegExp(`(${NUM_RE})\\s*(kg|kilos?|kilogramos?|gr|grs|gramos?|g|ml|mililitros?|cc|lts?|litros?|l)\\b`).exec(frag);
  if (m) {
    const n = numVal(m[1]);
    const u = m[2];
    const rest = frag.slice(0, m.index) + " " + frag.slice(m.index + m[0].length);
    if (/^(kg|kilo)/.test(u)) return { kind: "mass", value: n * 1000, rest };
    if (/^(ml|mililitro|cc)/.test(u)) return { kind: "volume", value: n, rest };
    if (/^(l|lt|lts|litro)/.test(u)) return { kind: "volume", value: n * 1000, rest };
    return { kind: "mass", value: n, rest };
  }
  // 2) medidas caseras: 2 vasos, 1 taza, media taza, 3 cucharadas
  m = new RegExp(`(${NUM_RE})\\s*(vasos?|tazas?|platos?|cucharadas?|cucharaditas?|porcion(?:es)?|rebanadas?|tajadas?|rodajas?|botellas?|latas?|scoops?|piezas?|trozos?|presas?)\\b`).exec(frag);
  if (m) {
    return { kind: "household", value: numVal(m[1]), unit: m[2].replace(/(es|s)$/, ""), rest: frag.slice(0, m.index) + " " + frag.slice(m.index + m[0].length) };
  }
  // 3) conteo simple: "2 huevos", "un platano"
  m = new RegExp(`(?:^|\\s)(${NUM_RE})\\s+(?=[a-z])`).exec(frag);
  if (m) return { kind: "count", value: numVal(m[1]), rest: frag.slice(0, m.index) + " " + frag.slice(m.index + m[0].length) };
  return { kind: "none", value: 0, rest: frag };
}

// ---------------------------------------------------------------------------
// Coincidencia de alimentos
// ---------------------------------------------------------------------------
function canonicalTokens(s: string): string[] {
  return contentTokens(s).map((t) => ALIASES[t] ?? t);
}

function rank(query: string[], foods: ParserFood[], wantRaw: boolean, smallAmount: boolean, liquid = false): Array<{ f: ParserFood; score: number }> {
  const q = new Set(query);
  const hasState = query.some((t) => /^(crud|cocid|frit|sancochad|plancha|hervid|asad)/.test(t));
  const out: Array<{ f: ParserFood; score: number }> = [];
  for (const f of foods) {
    if (f.is_combo) continue;
    const ft = canonicalTokens(f.name);
    if (ft.length === 0) continue;
    const fset = new Set(ft);
    let hit = 0;
    q.forEach((t) => { if (fset.has(t) || ft.some((x) => x.startsWith(t) && t.length >= 4)) hit++; });
    if (hit === 0) continue;
    const coverage = hit / q.size;
    let score = coverage * 2 + hit / fset.size;
    if (liquid && f.serving_unit === "ml") score += 0.6; // "300 ml de maracuyá" → jugo, no la fruta
    if (!hasState && ft.some((x) => /^(cocid|sancochad)/.test(x))) score += 0.3;
    if (!hasState && wantRaw && ft.some((x) => /^crud/.test(x))) score += 0.5;
    if (!hasState && smallAmount && ft.some((x) => /^crud/.test(x))) score += 0.2;
    if (f.is_supplement && !query.some((t) => ["whey", "creatina", "bcaa", "maltodextrina", "cafeina", "maca"].includes(t))) score -= 1;
    if (coverage >= 0.5) out.push({ f, score });
  }
  return out.sort((a, b) => b.score - a.score);
}

function matchFood(nameFrag: string, foods: ParserFood[], grams: number, liquid = false): { food: ParserFood | null; candidates: ParserFood[] } {
  const q = canonicalTokens(nameFrag);
  if (q.length === 0) return { food: null, candidates: [] };
  const byName = (n: string) => foods.find((f) => !f.is_combo && norm(f.name) === norm(n)) ?? null;

  // Alimento por defecto cuando el usuario solo dice "arroz", "pollo"...
  const hasState = q.some((t) => /^(crud|cocid|frit|sancochad|plancha|hervid|asad|integral|chaufa)/.test(t));
  const keys = q.filter((t) => DEFAULT_FOOD[t]);
  let preferred: ParserFood | null = null;
  if (q.length === 1 && keys.length === 1) {
    const name = keys[0] === "avena" && grams > 0 && grams <= 100 ? "Avena cruda" : DEFAULT_FOOD[keys[0]];
    preferred = byName(name);
    // En volumen, si el alimento por defecto es sólido, no se fuerza (puede haber una bebida).
    if (liquid && preferred && preferred.serving_unit !== "ml") preferred = null;
  }

  const ranked = rank(q, foods, q.includes("avena") && grams > 0 && grams <= 100, grams > 0 && grams <= 60, liquid);
  const candidates = ranked.slice(0, 4).map((r) => r.f);
  if (preferred) {
    const rest = candidates.filter((c) => c.id !== preferred!.id);
    return { food: preferred, candidates: [preferred, ...rest].slice(0, 4) };
  }
  if (ranked.length === 0) {
    // Palabra clave con alimento por defecto aunque haya más palabras ("arroz blanco")
    if (keys.length > 0 && !hasState) {
      const p = byName(DEFAULT_FOOD[keys[0]]);
      if (p) return { food: p, candidates: [p] };
    }
    return { food: null, candidates: [] };
  }
  return { food: ranked[0].f, candidates };
}

// ---------------------------------------------------------------------------
// Conversión a cantidad de logFood
// ---------------------------------------------------------------------------
function unitGramsFor(nameTokens: string[], food: ParserFood): number {
  if (food.serving_unit === "ml") return food.serving_size; // "un jugo" = una porción de bebida
  for (const t of nameTokens) if (UNIT_GRAMS[t]) return UNIT_GRAMS[t];
  const ft = canonicalTokens(food.name);
  for (const t of ft) if (UNIT_GRAMS[t]) return UNIT_GRAMS[t];
  return food.serving_size > 1 ? food.serving_size : 100;
}

function householdToAmount(q: Qty, food: ParserFood, nameTokens: string[]): number {
  const n = q.value;
  const liquid = food.serving_unit === "ml";
  const per: Record<string, number> = {
    vaso: 250, taza: liquid ? 240 : 160, cucharada: 15, cucharadita: 5, scoop: 30,
    botella: 500, lata: 330, plato: liquid ? 250 : 250, rebanada: 30, tajada: 30, rodaja: 20
  };
  const unit = q.unit ?? "";
  if (food.serving_unit === "unidad") return n; // "2 porciones de empanada" → 2 unidades
  if (unit === "porcion" || unit === "pieza" || unit === "trozo" || unit === "presa") {
    const ug = UNIT_GRAMS[nameTokens.find((t) => UNIT_GRAMS[t]) ?? ""];
    return n * (ug ?? food.serving_size);
  }
  if (unit === "plato" && food.serving_size >= 200) return n * food.serving_size;
  return n * (per[unit] ?? food.serving_size);
}

let _seq = 0;
const key = () => `it_${Date.now().toString(36)}_${(_seq++).toString(36)}`;

function compute(food: ParserFood, amount: number) {
  const factor = food.serving_unit === "unidad" ? amount : amount / 100;
  return { kcal: food.kcal * factor, protein_g: food.protein_g * factor, carbs_g: food.carbs_g * factor, fat_g: food.fat_g * factor };
}

/** Recalcula un item tras cambiar de alimento o de cantidad (lo usa la UI). */
export function recompute(item: ParsedItem, food: ParserFood, amount: number): ParsedItem {
  const m = compute(food, amount);
  return {
    ...item, food, amount, unmatched: false, ...m,
    amountLabel: food.serving_unit === "unidad" ? `${round(amount)} unid` : `${round(amount)} ${food.serving_unit}`
  };
}

const round = (n: number) => Math.round(n * 10) / 10;

const WATER_RE = /^(agua|aguas|h2o)$/;

// ---------------------------------------------------------------------------
// API principal
// ---------------------------------------------------------------------------
export function parseMealText(input: string, foods: ParserFood[], now = new Date()): ParseResult {
  let text = norm(input).replace(/\s+/g, " ");
  // "1 y medio" → 1.5 (antes de separar por " y ")
  text = text.replace(new RegExp(`\\b(\\d+|un|uno|una|dos|tres|cuatro|cinco)\\s+y\\s+medi[oa]\\b`, "g"), (_m, a) => String(numVal(a) + 0.5));

  const segments = segmentByMeal(text, defaultMealByHour(now));
  const items: ParsedItem[] = [];

  for (const seg of segments) {
    const frags = seg.text.split(/[,;\n+]|\.(?=\s|$)| y | e |\bmas\b/).map((s) => s.trim()).filter(Boolean);
    const expanded: string[] = [];
    for (const f of frags) {
      const parts = f.split(/\bcon\b/).map((p) => p.trim()).filter(Boolean);
      if (parts.length === 2) {
        // Se separa ("cuy asado con papa amarilla") solo si cada lado es un alimento
        // y NINGÚN alimento de la base cubre la frase completa (p. ej. "arroz con pollo" sí existe).
        const whole = extractQty(f).rest;
        const wq = canonicalTokens(whole);
        const w = matchFood(whole, foods, 0);
        const covers = !!w.food && wq.every((t) => canonicalTokens(w.food!.name).some((x) => x === t || x.startsWith(t)));
        const a = matchFood(extractQty(parts[0]).rest, foods, 0).food;
        const b = matchFood(extractQty(parts[1]).rest, foods, 0).food;
        if (!covers && a && b) { expanded.push(parts[0], parts[1]); continue; }
      }
      expanded.push(f);
    }
    for (const frag of expanded) {
      const q = extractQty(frag);
      const nameTokens = canonicalTokens(q.rest);
      if (nameTokens.length === 0) continue; // "etc", "tanto tanto", etc.

      // ---------- AGUA ----------
      if (WATER_RE.test(nameTokens[0] === "agua" ? "agua" : "") || nameTokens.every((t) => t === "agua" || t === "mineral" || t === "natural" || t === "potable")) {
        let ml = 0, estimated = false;
        if (q.kind === "volume") ml = q.value;
        else if (q.kind === "household") ml = q.value * ({ vaso: 250, taza: 240, botella: 500, lata: 330, cucharada: 15 } as Record<string, number>)[q.unit ?? "vaso"] || q.value * 250;
        else if (q.kind === "mass") ml = q.value;
        else if (q.kind === "count") ml = q.value * 250;
        else { ml = 250; estimated = true; }
        items.push({
          key: key(), raw: frag, kind: "water", meal: seg.meal, food: null, candidates: [], amount: ml,
          amountLabel: ml >= 1000 ? `${round(ml / 1000)} L` : `${Math.round(ml)} ml`, ml,
          kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, estimated, unmatched: false
        });
        continue;
      }

      // ---------- ALIMENTO ----------
      const grams = q.kind === "mass" || q.kind === "volume" ? q.value : 0;
      const liquid = q.kind === "volume" || (q.kind === "household" && /^(vaso|botella|lata|taza)$/.test(q.unit ?? ""));
      const { food, candidates } = matchFood(q.rest, foods, grams, liquid);
      if (!food) {
        items.push({
          key: key(), raw: frag, kind: "food", meal: seg.meal, food: null, candidates: [], amount: grams,
          amountLabel: grams > 0 ? `${grams} g` : "?", ml: 0, kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, estimated: false, unmatched: true
        });
        continue;
      }

      let amount: number, estimated = false;
      if (q.kind === "mass" || q.kind === "volume") {
        amount = food.serving_unit === "unidad" ? q.value / unitGramsFor(nameTokens, food) : q.value;
      } else if (q.kind === "count") {
        amount = food.serving_unit === "unidad" ? q.value : q.value * unitGramsFor(nameTokens, food);
      } else if (q.kind === "household") {
        amount = householdToAmount(q, food, nameTokens);
      } else {
        amount = food.serving_unit === "unidad" ? 1 : food.serving_size;
        estimated = true;
      }
      amount = round(amount);
      const m = compute(food, amount);
      items.push({
        key: key(), raw: frag, kind: "food", meal: seg.meal, food, candidates, amount,
        amountLabel: food.serving_unit === "unidad" ? `${amount} unid` : `${amount} ${food.serving_unit}`,
        ml: 0, ...m, estimated, unmatched: false
      });
    }
  }
  return { items, totalWaterMl: items.filter((i) => i.kind === "water").reduce((a, b) => a + b.ml, 0) };
}
