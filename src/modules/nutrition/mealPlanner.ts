/**
 * mealPlanner.ts
 * ----------------------------------------------------------------------------
 * Arma un día de comidas a partir de tus objetivos (kcal y macros) con la base
 * de alimentos de la app. Es 100 % local y por reglas (sin IA):
 *   - Cada comida tiene "ranuras" (proteína, carbohidrato, verdura, grasa, fruta, lácteo)
 *     con varias opciones; "Otro menú" y "cambiar" rotan las opciones.
 *   - Proteína: se dimensiona para cubrir la parte de proteína de esa comida.
 *   - Carbohidrato: absorbe las calorías restantes de la comida (así el día cuadra con tu objetivo).
 *   - Verdura, grasa y fruta: porciones fijas razonables.
 * Módulo PURO (recibe la lista de alimentos por parámetro).
 */
import { norm, type ParserFood, type MealName } from "./mealParser";

export type Role = "protein" | "carb" | "veg" | "fat" | "fruit" | "dairy";

export interface Targets { kcal: number; protein: number; carbs: number; fat: number }

export interface PlanItem {
  role: Role;
  food: ParserFood;
  amount: number;           // g / ml, o nº de unidades
  kcal: number; protein_g: number; carbs_g: number; fat_g: number;
}

export interface PlanSlot {
  role: Role;
  options: ParserFood[];    // alternativas (la elegida es options[idx])
  idx: number;
}

export interface PlanMeal {
  meal: MealName;
  share: number;            // fracción de las kcal del día
  slots: PlanSlot[];
  items: PlanItem[];
}

export interface DayPlan {
  meals: PlanMeal[];
  totals: { kcal: number; protein: number; carbs: number; fat: number };
  targets: Targets;
}

export interface PlanOptions {
  meals: 3 | 4 | 5;
  vegetarian: boolean;
  seed: number;
}

// ---------------------------------------------------------------------------
// Opciones por rol y comida (nombres EXACTOS de la base de alimentos)
// ---------------------------------------------------------------------------
const PROT_MAIN = ["Pechuga de pollo cocida", "Carne magra de res cocida", "Merluza cocida", "Atún en agua (lata)", "Pechuga de pavo cocida", "Salmón cocido", "Pescado blanco a la plancha"];
const PROT_VEG = ["Lentejas cocidas", "Garbanzos cocidos", "Tofu firme cocido", "Frijoles negros cocidos", "Tempeh", "Huevo entero cocido", "Queso fresco"];
const PROT_BREAKFAST = ["Huevo entero cocido", "Yogur griego natural", "Queso fresco", "Tortilla de huevo (2 huevos)"];
const CARB_MAIN = ["Arroz blanco cocido", "Papa sancochada", "Camote cocido", "Quinoa cocida", "Pasta cocida", "Yuca cocida", "Arroz integral cocido"];
const CARB_BREAKFAST = ["Pan integral", "Avena cruda", "Pan francés", "Tostada integral", "Granola"];
const VEG = ["Verduras mixtas cocidas", "Ensalada mixta", "Brócoli"];
const FAT_MAIN = ["Palta/aguacate", "Aceite de oliva"];
const FRUIT = ["Plátano", "Manzana", "Papaya", "Naranja", "Fresas", "Mango"];
const SNACK_PROT = ["Yogur griego natural", "Whey protein concentrate", "Queso fresco"];
const SNACK_FAT = ["Almendras", "Nueces", "Maní/cacahuate"];

interface SlotSpec { role: Role; names: string[]; vegNames?: string[] }
interface MealSpec { meal: MealName; slots: SlotSpec[] }

const SPECS: Record<MealName, MealSpec> = {
  desayuno: { meal: "desayuno", slots: [
    { role: "protein", names: PROT_BREAKFAST }, { role: "carb", names: CARB_BREAKFAST }, { role: "fruit", names: FRUIT }
  ] },
  almuerzo: { meal: "almuerzo", slots: [
    { role: "protein", names: PROT_MAIN, vegNames: PROT_VEG }, { role: "carb", names: CARB_MAIN },
    { role: "veg", names: VEG }, { role: "fat", names: FAT_MAIN }
  ] },
  cena: { meal: "cena", slots: [
    { role: "protein", names: PROT_MAIN.slice().reverse(), vegNames: PROT_VEG.slice().reverse() }, { role: "carb", names: CARB_MAIN.slice().reverse() },
    { role: "veg", names: VEG.slice().reverse() }, { role: "fat", names: FAT_MAIN.slice().reverse() }
  ] },
  snack: { meal: "snack", slots: [
    { role: "protein", names: SNACK_PROT }, { role: "fruit", names: FRUIT.slice().reverse() }, { role: "fat", names: SNACK_FAT }
  ] }
};

const SHARES: Record<3 | 4 | 5, Array<[MealName, number]>> = {
  3: [["desayuno", 0.3], ["almuerzo", 0.4], ["cena", 0.3]],
  4: [["desayuno", 0.25], ["almuerzo", 0.35], ["snack", 0.12], ["cena", 0.28]],
  5: [["desayuno", 0.22], ["snack", 0.1], ["almuerzo", 0.32], ["snack", 0.1], ["cena", 0.26]]
};

// ---------------------------------------------------------------------------
// Cálculo de porciones
// ---------------------------------------------------------------------------
const per = (f: ParserFood, amount: number) => (f.serving_unit === "unidad" ? amount : amount / 100);

function makeItem(role: Role, food: ParserFood, amount: number): PlanItem {
  const k = per(food, amount);
  return { role, food, amount, kcal: food.kcal * k, protein_g: food.protein_g * k, carbs_g: food.carbs_g * k, fat_g: food.fat_g * k };
}

const roundAmount = (f: ParserFood, a: number): number =>
  f.serving_unit === "unidad" ? Math.max(1, Math.round(a * 2) / 2) : Math.max(5, Math.round(a / 5) * 5);

/** Gramos de una ranura "fija" (no dependiente de macros). */
function fixedAmount(role: Role, f: ParserFood, meal: MealName): number {
  const unit = f.serving_unit === "unidad";
  const n = norm(f.name);
  switch (role) {
    case "veg": return meal === "desayuno" ? 0 : 150;
    case "fruit": return unit ? 1 : 150;
    case "dairy": return 150;
    case "fat":
      if (/aceite/.test(n)) return 10;                 // 10 ml
      if (/almendra|nuez|nueces|mani|cacahuate/.test(n)) return 20;
      return unit ? 1 : 60;                            // palta
    default: return f.serving_size || 100;
  }
}

/** Resuelve las cantidades de una comida para que cuadre con sus kcal/proteína objetivo. */
export function solveMeal(meal: PlanMeal, mealKcal: number, mealProtein: number): PlanMeal {
  const chosen = meal.slots.map((s) => ({ s, f: s.options[s.idx % s.options.length] })).filter((x) => !!x.f);
  const items: PlanItem[] = [];

  // 1) Ranuras fijas (verdura, grasa, fruta, lácteo)
  let used = 0, protSoFar = 0;
  for (const { s, f } of chosen) {
    if (s.role === "protein" || s.role === "carb") continue;
    const it = makeItem(s.role, f, roundAmount(f, fixedAmount(s.role, f, meal.meal)));
    if (it.amount > 0) { items.push(it); used += it.kcal; protSoFar += it.protein_g; }
  }
  // 2) Proteína: cubre ~70 % de la proteína de la comida (lo demás lo aportan otros alimentos)
  const pr = chosen.find((x) => x.s.role === "protein");
  if (pr) {
    const f = pr.f;
    const protPerUnit = per(f, 1) > 0 ? f.protein_g * per(f, 1) : 0;
    const need = Math.max(0, mealProtein * 0.7 - protSoFar);
    let amount = protPerUnit > 0 ? need / protPerUnit : f.serving_size;
    amount = f.serving_unit === "unidad" ? Math.min(4, Math.max(1, amount)) : Math.min(meal.meal === "snack" ? 150 : 300, Math.max(meal.meal === "snack" ? 30 : 60, amount));
    // Nunca más del 60 % de las kcal de la comida
    const it0 = makeItem("protein", f, roundAmount(f, amount));
    const cap = mealKcal * 0.6;
    const it = it0.kcal > cap ? makeItem("protein", f, roundAmount(f, amount * (cap / it0.kcal))) : it0;
    items.push(it); used += it.kcal;
  }
  // 3) Carbohidrato: rellena las kcal que faltan
  const cb = chosen.find((x) => x.s.role === "carb");
  if (cb) {
    const f = cb.f;
    const kcalPerUnit = f.kcal * per(f, 1);
    const remaining = mealKcal - used;
    let amount = kcalPerUnit > 0 ? remaining / kcalPerUnit : 0;
    amount = f.serving_unit === "unidad" ? Math.min(6, Math.max(0, amount)) : Math.min(500, Math.max(0, amount));
    if (amount >= (f.serving_unit === "unidad" ? 0.5 : 20)) items.push(makeItem("carb", f, roundAmount(f, amount)));
  }
  // Orden estable por rol
  const order: Role[] = ["protein", "carb", "veg", "fruit", "dairy", "fat"];
  items.sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role));
  return { ...meal, items };
}

function sumTotals(meals: PlanMeal[]) {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const m of meals) for (const i of m.items) { t.kcal += i.kcal; t.protein += i.protein_g; t.carbs += i.carbs_g; t.fat += i.fat_g; }
  return t;
}

// ---------------------------------------------------------------------------
// API principal
// ---------------------------------------------------------------------------
export function buildDayPlan(foods: ParserFood[], targets: Targets, opts: PlanOptions): DayPlan {
  const byName = new Map(foods.filter((f) => !f.is_combo).map((f) => [norm(f.name), f]));
  const pick = (names: string[]) => names.map((n) => byName.get(norm(n))).filter((f): f is ParserFood => !!f);

  const meals: PlanMeal[] = SHARES[opts.meals].map(([mealName, share], i) => {
    const spec = SPECS[mealName];
    const slots: PlanSlot[] = spec.slots.map((sl, j) => {
      const names = opts.vegetarian && sl.vegNames ? sl.vegNames : sl.names;
      let options = pick(names);
      // Vegetariano: nada de carne/pescado en ranuras no marcadas
      if (opts.vegetarian) options = options.filter((f) => !/\b(pollo|res|pavo|salmon|merluza|pescado|atun|cerdo|carne|jamon|cordero)\b/.test(norm(f.name)));
      return { role: sl.role, options, idx: (opts.seed + i * 2 + j) % Math.max(1, options.length) };
    }).filter((sl) => sl.options.length > 0);
    return { meal: mealName, share, slots, items: [] };
  });

  const solved = calibrate(meals.map((m) => solveMeal(m, targets.kcal * m.share, targets.protein * m.share)), targets);
  return { meals: solved, totals: sumTotals(solved), targets };
}

/**
 * Pasada final: si el día se desvía más de un 2 % de las kcal objetivo, reparte la diferencia
 * entre los carbohidratos de las comidas principales (los más flexibles).
 */
function calibrate(meals: PlanMeal[], targets: Targets): PlanMeal[] {
  let out = meals;
  for (let pass = 0; pass < 3; pass++) {
    const diff = targets.kcal - sumTotals(out).kcal;
    if (Math.abs(diff) <= targets.kcal * 0.02) break;
    const carbShare = out.reduce((a, m) => a + (m.items.some((i) => i.role === "carb") ? m.share : 0), 0);
    if (carbShare <= 0) break;
    out = out.map((m) => {
      const ci = m.items.findIndex((i) => i.role === "carb");
      if (ci < 0) return m;
      const it = m.items[ci];
      const kpu = it.food.kcal * per(it.food, 1);
      if (kpu <= 0) return m;
      const unit = it.food.serving_unit === "unidad";
      const raw = it.amount + (diff * (m.share / carbShare)) / kpu;
      const amount = roundAmount(it.food, unit ? Math.min(6, Math.max(0.5, raw)) : Math.min(600, Math.max(20, raw)));
      const items = m.items.slice();
      items[ci] = makeItem("carb", it.food, amount);
      return { ...m, items };
    });
  }
  return out;
}

/** Cambia la opción de una ranura (siguiente alimento) y recalcula esa comida. */
export function swapSlot(plan: DayPlan, mealIdx: number, role: Role): DayPlan {
  const meals = plan.meals.map((m, i) => {
    if (i !== mealIdx) return m;
    const slots = m.slots.map((s) => (s.role === role ? { ...s, idx: (s.idx + 1) % s.options.length } : s));
    return solveMeal({ ...m, slots }, plan.targets.kcal * m.share, plan.targets.protein * m.share);
  });
  const cal = calibrate(meals, plan.targets);
  return { ...plan, meals: cal, totals: sumTotals(cal) };
}
