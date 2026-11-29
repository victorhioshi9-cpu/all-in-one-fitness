/**
 * onlineFoodSearch.ts — búsqueda de alimentos por internet.
 *   - Open Food Facts (sin clave): millones de productos envasados, incluidos de Perú.
 *   - USDA FoodData Central: alimentos genéricos (en inglés). Usa la clave "DEMO_KEY"
 *     (límite bajo de uso); puedes guardar tu propia clave gratis en AsyncStorage
 *     con la clave "aio_usda_key" (https://fdc.nal.usda.gov/api-key-signup.html).
 * Todos los valores se normalizan a "por 100 g". El usuario elige y se guarda en su base local.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface OnlineFood {
  source: "openfoodfacts" | "usda";
  externalId: string;
  name: string;
  brand?: string;
  barcode?: string;
  kcal: number; protein_g: number; carbs_g: number; fat_g: number; fiber_g: number;
}

const withTimeout = async (url: string, ms = 12000): Promise<any> => {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { "User-Agent": "AllInOneFitness/0.3.9 (android)" } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
};

const n = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export async function searchOpenFoodFacts(query: string): Promise<OnlineFood[]> {
  const url =
    `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}` +
    `&search_simple=1&action=process&json=1&page_size=25&fields=code,product_name,brands,nutriments`;
  const json = await withTimeout(url);
  const out: OnlineFood[] = [];
  for (const p of json?.products ?? []) {
    const nu = p.nutriments ?? {};
    const kcal = nu["energy-kcal_100g"] ?? (nu["energy_100g"] != null ? nu["energy_100g"] / 4.184 : null);
    if (!p.product_name || kcal == null) continue;
    out.push({
      source: "openfoodfacts", externalId: String(p.code ?? ""), name: String(p.product_name).trim(),
      brand: p.brands ? String(p.brands).split(",")[0].trim() : undefined, barcode: p.code ? String(p.code) : undefined,
      kcal: Math.round(n(kcal)), protein_g: n(nu.proteins_100g), carbs_g: n(nu.carbohydrates_100g),
      fat_g: n(nu.fat_100g), fiber_g: n(nu.fiber_100g)
    });
  }
  return out;
}

export async function searchUsda(query: string): Promise<OnlineFood[]> {
  const key = (await AsyncStorage.getItem("aio_usda_key").catch(() => null)) || "DEMO_KEY";
  const url =
    `https://api.nal.usda.gov/fdc/v1/foods/search?query=${encodeURIComponent(query)}` +
    `&pageSize=20&dataType=Foundation,SR%20Legacy&api_key=${key}`;
  const json = await withTimeout(url);
  const out: OnlineFood[] = [];
  for (const f of json?.foods ?? []) {
    const get = (id: number) => n((f.foodNutrients ?? []).find((x: any) => x.nutrientId === id)?.value);
    const kcal = get(1008);
    if (!f.description || !kcal) continue;
    out.push({
      source: "usda", externalId: String(f.fdcId), name: String(f.description),
      kcal: Math.round(kcal), protein_g: get(1003), carbs_g: get(1005), fat_g: get(1004), fiber_g: get(1079)
    });
  }
  return out;
}

/** Busca en ambas fuentes; si una falla, devuelve lo de la otra. */
export async function searchOnline(query: string): Promise<{ foods: OnlineFood[]; errors: string[] }> {
  const errors: string[] = [];
  const [off, usda] = await Promise.all([
    searchOpenFoodFacts(query).catch((e) => { errors.push("Open Food Facts: " + String(e?.message ?? e)); return [] as OnlineFood[]; }),
    searchUsda(query).catch((e) => { errors.push("USDA: " + String(e?.message ?? e)); return [] as OnlineFood[]; })
  ]);
  return { foods: [...off, ...usda], errors };
}
