/**
 * foodRepo.ts - Persistencia de alimentos y log de nutrición.
 *   - Inserta los alimentos precargados si no existen.
 *   - Busca por nombre (LIKE).
 *   - Registra comidas en `nutrition_logs` calculando macros por gramo.
 *   - Suma macros diarios.
 */
import { openDatabase, queryAsync, execAsync } from "@/modules/persistence/db";
import { PRELOAD_FOODS, PRELOAD_COMBOS, type FoodTemplate } from "./foodTemplates";
import { EXTENDED_FOODS } from "./foodDatabase";
import { norm } from "./mealParser";
import { toLocalISO } from "@/modules/intelligence/dateUtils";

export interface FoodRow {
  id: string;
  name: string;
  brand?: string;
  barcode?: string;
  serving_unit: "g" | "ml" | "unidad";
  serving_size: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  is_supplement: number;
  is_combo: number;
  source?: string;
  combo_items?: string | null;
}

const uid = () => `food_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

/** Inserta los alimentos precargados (idempotente). */
export async function ensurePreloadedFoods(): Promise<void> {
  const db = await openDatabase();
  const { queryAsync: q } = await import("@/modules/persistence/db");
  // Idempotente POR NOMBRE: así los alimentos nuevos también llegan a quien ya
  // tenía la base cargada (antes solo se insertaban en instalaciones nuevas).
  const existingRows = await q<{ name: string }>(db, "SELECT name FROM foods WHERE source = 'precargado'", []);
  const existingNames = new Set(existingRows.map((r) => r.name));
  const seen = new Set<string>();
  const ALL_FOODS = [...PRELOAD_FOODS, ...EXTENDED_FOODS].filter((f) => (seen.has(f.name) ? false : (seen.add(f.name), true)));
  const missing = ALL_FOODS.filter((f) => !existingNames.has(f.name));
  const combosMissing = PRELOAD_COMBOS.filter((c) => !existingNames.has(c.name));
  if (missing.length === 0 && combosMissing.length === 0) return;

  const now = Date.now();
  // Una sola transacción: insertar cientos de filas de una en una era lentísimo.
  await db.withTransactionAsync(async () => {
    for (const f of missing) {
      await execAsync(
        db,
        `INSERT OR IGNORE INTO foods
          (id, name, brand, barcode, serving_unit, serving_size,
           kcal, protein_g, carbs_g, fat_g, fiber_g, is_supplement,
           source, is_combo, combo_items, created_at, updated_at, synced_at)
         VALUES (?, ?, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?, 'precargado', 0, NULL, ?, ?, NULL)`,
        [uid(), f.name, f.serving_unit, f.serving_size,
         f.kcal, f.protein_g, f.carbs_g, f.fat_g, f.fiber_g ?? 0, f.is_supplement ? 1 : 0,
         now, now]
      );
    }
  });

  // Combos
  for (const combo of combosMissing) {
    // Resolver food_id de cada item por name
    const items: Array<{ food_id: string; grams: number }> = [];
    for (const item of combo.items) {
      const found = await q<{ id: string }>(db, "SELECT id FROM foods WHERE name = ? LIMIT 1", [item.name]);
      if (found[0]) items.push({ food_id: found[0].id, grams: item.grams });
    }
    const comboId = uid();
    await execAsync(
      db,
      `INSERT OR IGNORE INTO foods
        (id, name, brand, barcode, serving_unit, serving_size,
         kcal, protein_g, carbs_g, fat_g, fiber_g, is_supplement,
         source, is_combo, combo_items, created_at, updated_at, synced_at)
       VALUES (?, ?, NULL, NULL, 'unidad', 1, 0, 0, 0, 0, 0, 0, 'precargado', 1, ?, ?, ?, NULL)`,
      [comboId, combo.name, JSON.stringify(items), now, now]
    );
  }
}

export async function searchFoods(query: string): Promise<FoodRow[]> {
  const db = await openDatabase();
  return queryAsync<FoodRow>(
    db,
    `SELECT * FROM foods WHERE name LIKE ? ORDER BY is_supplement ASC, name ASC LIMIT 50`,
    [`%${query}%`]
  );
}

export async function getAllFoods(): Promise<FoodRow[]> {
  const db = await openDatabase();
  return queryAsync<FoodRow>(db, "SELECT * FROM foods ORDER BY name ASC", []);
}

export async function getFoodById(id: string): Promise<FoodRow | null> {
  const db = await openDatabase();
  const rows = await queryAsync<FoodRow>(db, "SELECT * FROM foods WHERE id = ?", [id]);
  return rows[0] ?? null;
}

export interface FoodLogInput {
  foodId: string;
  grams: number;        // cantidad consumida en g/ml/unidades
  mealName?: string;    // 'desayuno' | 'almuerzo' | 'cena' | 'snack'
}

export interface FoodLogResult {
  id: string;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
}

/** Registra una comida en nutrition_logs calculando los macros por gramo. */
export async function logFood(input: FoodLogInput): Promise<FoodLogResult> {
  const db = await openDatabase();
  const food = await getFoodById(input.foodId);
  if (!food) throw new Error("Food not found: " + input.foodId);

  // Si es combo, expandir items
  if (food.is_combo) {
    const items: Array<{ food_id: string; grams: number }> = food.combo_items ? JSON.parse(food.combo_items) : [];
    let total = { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 };
    for (const item of items) {
      const sub = await logFood({ foodId: item.food_id, grams: item.grams, mealName: input.mealName });
      total.kcal += sub.kcal;
      total.protein_g += sub.protein_g;
      total.carbs_g += sub.carbs_g;
      total.fat_g += sub.fat_g;
      total.fiber_g += sub.fiber_g;
    }
    return { id: "combo", ...total };
  }

  // Calcular macros por factor (por 100g o por unidad)
  const factor = food.serving_unit === "unidad"
    ? input.grams  // cantidad = número de unidades
    : input.grams / 100;  // cantidad en gramos / 100

  const kcal = food.kcal * factor;
  const protein_g = food.protein_g * factor;
  const carbs_g = food.carbs_g * factor;
  const fat_g = food.fat_g * factor;
  const fiber_g = food.fiber_g * factor;

  const id = `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const now = Date.now();
  const today = toLocalISO(new Date());
  await execAsync(
    db,
    `INSERT INTO nutrition_logs
      (id, day, meal_name, kcal, protein_g, carbs_g, fat_g, fiber_g,
       is_supplement, logged_at, created_at, updated_at, synced_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [id, today, input.mealName ?? null, kcal, protein_g, carbs_g, fat_g, fiber_g,
     food.is_supplement, now, now, now]
  );

  return { id, kcal, protein_g, carbs_g, fat_g, fiber_g };
}

/** Macros diarios agregados. */
export async function getDailyMacros(dayIso?: string): Promise<{
  kcal: number; protein_g: number; carbs_g: number; fat_g: number; fiber_g: number;
  entries: any[];
}> {
  const day = dayIso ?? toLocalISO(new Date());
  const db = await openDatabase();
  const rows = await queryAsync<any>(
    db,
    `SELECT * FROM nutrition_logs WHERE day = ? ORDER BY logged_at ASC`,
    [day]
  );
  const total = rows.reduce((acc: any, r: any) => ({
    kcal: acc.kcal + r.kcal,
    protein_g: acc.protein_g + r.protein_g,
    carbs_g: acc.carbs_g + r.carbs_g,
    fat_g: acc.fat_g + r.fat_g,
    fiber_g: (acc.fiber_g ?? 0) + (r.fiber_g ?? 0)
  }), { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 });
  return { ...total, entries: rows };
}

/** Agua diaria. */
export async function addWater(ml: number): Promise<void> {
  const db = await openDatabase();
  const id = `w_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const now = Date.now();
  const today = toLocalISO(new Date());
  await execAsync(
    db,
    `INSERT INTO hydration_logs (id, day, ml, logged_at, created_at, updated_at, synced_at)
     VALUES (?, ?, ?, ?, ?, ?, NULL)`,
    [id, today, ml, now, now, now]
  );
}

export async function getDailyWater(dayIso?: string): Promise<number> {
  const day = dayIso ?? toLocalISO(new Date());
  const db = await openDatabase();
  const rows = await queryAsync<{ total: number | null }>(
    db,
    "SELECT COALESCE(SUM(ml), 0) as total FROM hydration_logs WHERE day = ?",
    [day]
  );
  return rows[0]?.total ?? 0;
}

/** Suplementos diarios. */
export async function getDailySupplements(dayIso?: string): Promise<any[]> {
  const day = dayIso ?? toLocalISO(new Date());
  const db = await openDatabase();
  return queryAsync<any>(
    db,
    "SELECT * FROM supplement_logs WHERE day = ? ORDER BY taken_at ASC",
    [day]
  );
}


// ============================================================================
// Búsqueda inteligente (sin tildes, varias palabras, ordenada por relevancia)
// ============================================================================
export async function searchFoodsSmart(query: string, limit = 60): Promise<FoodRow[]> {
  const q = norm(query).replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((t) => t.length > 0);
  if (q.length === 0) return [];
  const all = await getAllFoods();
  const scored: Array<{ f: FoodRow; score: number }> = [];
  for (const f of all) {
    const n = norm(f.name);
    let ok = true, score = 0;
    for (const t of q) {
      const stem = t.length > 3 && t.endsWith("s") ? t.slice(0, -1) : t;
      const idx = n.indexOf(stem);
      if (idx < 0) { ok = false; break; }
      score += idx === 0 ? 3 : n.includes(" " + stem) ? 2 : 1;
    }
    if (!ok) continue;
    if (n === q.join(" ")) score += 5;
    score -= n.length / 100;                 // nombres cortos primero
    if (f.is_supplement) score -= 0.5;
    if (f.source === "custom") score += 0.5; // lo tuyo primero
    scored.push({ f, score });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.f);
}

// ============================================================================
// Alimentos propios, recetas, online e importación
// ============================================================================
export interface NewFoodInput {
  name: string;
  brand?: string | null;
  barcode?: string | null;
  serving_unit: "g" | "ml" | "unidad";
  serving_size: number;
  /** Valores por 100 g/ml (o por unidad si serving_unit = "unidad"). */
  kcal: number; protein_g: number; carbs_g: number; fat_g: number; fiber_g?: number;
  source?: "custom" | "openfoodfacts" | "usda";
}

export async function createFood(input: NewFoodInput): Promise<FoodRow> {
  const db = await openDatabase();
  const name = input.name.trim();
  if (!name) throw new Error("Falta el nombre");
  const id = uid();
  const now = Date.now();
  await execAsync(
    db,
    `INSERT INTO foods
      (id, name, brand, barcode, serving_unit, serving_size, kcal, protein_g, carbs_g, fat_g, fiber_g,
       is_supplement, source, is_combo, combo_items, created_at, updated_at, synced_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0, NULL, ?, ?, NULL)`,
    [id, name, input.brand ?? null, input.barcode ?? null, input.serving_unit, input.serving_size || 100,
     input.kcal || 0, input.protein_g || 0, input.carbs_g || 0, input.fat_g || 0, input.fiber_g || 0,
     input.source ?? "custom", now, now]
  );
  return (await getFoodById(id))!;
}

/**
 * Receta: se guarda como un alimento normal con macros por 100 g calculados a partir
 * de los ingredientes, y porción = peso total. Así se registra y se encuentra por chat igual que cualquier otro.
 */
export async function createRecipe(
  name: string,
  ingredients: Array<{ foodId: string; grams: number }>,
  servings = 1
): Promise<FoodRow> {
  let total = { kcal: 0, p: 0, c: 0, f: 0, fib: 0, g: 0 };
  for (const ing of ingredients) {
    const food = await getFoodById(ing.foodId);
    if (!food || ing.grams <= 0) continue;
    const factor = food.serving_unit === "unidad" ? ing.grams : ing.grams / 100;
    total.kcal += food.kcal * factor; total.p += food.protein_g * factor; total.c += food.carbs_g * factor;
    total.f += food.fat_g * factor; total.fib += (food.fiber_g ?? 0) * factor;
    total.g += food.serving_unit === "unidad" ? ing.grams * 100 : ing.grams;   // unidades ≈ 100 g
  }
  if (total.g <= 0) throw new Error("La receta no tiene ingredientes válidos");
  const per100 = 100 / total.g;
  return createFood({
    name: `${name.trim()} (receta)`,
    serving_unit: "g",
    serving_size: Math.round(total.g / Math.max(1, servings)),
    kcal: +(total.kcal * per100).toFixed(1), protein_g: +(total.p * per100).toFixed(1),
    carbs_g: +(total.c * per100).toFixed(1), fat_g: +(total.f * per100).toFixed(1),
    fiber_g: +(total.fib * per100).toFixed(1), source: "custom"
  });
}

/**
 * Importa alimentos desde texto CSV/TSV (valores por 100 g). Cabecera opcional.
 * Columnas: nombre, kcal, proteina, carbohidratos, grasa, fibra(opcional)
 * Acepta separador coma, punto y coma o tabulador. Devuelve { added, skipped }.
 */
export async function importFoodsCsv(text: string): Promise<{ added: number; skipped: number }> {
  const db = await openDatabase();
  const existing = new Set((await getAllFoods()).map((f) => norm(f.name)));
  const now = Date.now();
  let added = 0, skipped = 0;
  const rows = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  await db.withTransactionAsync(async () => {
    for (const line of rows) {
      const sep = line.includes("\t") ? "\t" : line.includes(";") ? ";" : ",";
      const c = line.split(sep).map((x) => x.trim().replace(/^"|"$/g, ""));
      const num = (x?: string) => parseFloat((x ?? "0").replace(",", "."));
      const kcal = num(c[1]);
      if (c.length < 5 || !Number.isFinite(kcal) || !c[0] || /^nombre|^name|^alimento/i.test(c[0])) { skipped++; continue; }
      if (existing.has(norm(c[0]))) { skipped++; continue; }
      existing.add(norm(c[0]));
      await execAsync(
        db,
        `INSERT INTO foods
          (id, name, brand, barcode, serving_unit, serving_size, kcal, protein_g, carbs_g, fat_g, fiber_g,
           is_supplement, source, is_combo, combo_items, created_at, updated_at, synced_at)
         VALUES (?, ?, NULL, NULL, 'g', 100, ?, ?, ?, ?, ?, 0, 'custom', 0, NULL, ?, ?, NULL)`,
        [uid(), c[0], kcal, num(c[2]) || 0, num(c[3]) || 0, num(c[4]) || 0, num(c[5]) || 0, now, now]
      );
      added++;
    }
  });
  return { added, skipped };
}
