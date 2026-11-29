/**
 * foodDatabase.ts — convierte la tabla compacta (foodDatabaseData.ts) en FoodTemplate[].
 */
import { FOOD_DB_RAW } from "./foodDatabaseData";
import type { FoodTemplate } from "./foodTemplates";

const UNIT: Record<string, FoodTemplate["serving_unit"]> = { g: "g", ml: "ml", u: "unidad" };
const SUPPLEMENT_HINT = /proteína (vegetal|en barra)|caseína|gainer|pre-entreno|glutamina|omega 3|multivit|colágeno|gel energético|electrolitos|batido de proteína/i;

export function parseFoodTable(raw: string): FoodTemplate[] {
  const out: FoodTemplate[] = [];
  for (const line of raw.split("\n")) {
    const l = line.trim();
    if (!l || l.startsWith("#")) continue;
    const p = l.split("|");
    if (p.length < 8) continue;
    const [name, u, serv, kcal, prot, carb, fat, fib] = p;
    const num = (s: string) => (Number.isFinite(parseFloat(s)) ? parseFloat(s) : 0);
    out.push({
      name: name.trim(),
      serving_unit: UNIT[u.trim()] ?? "g",
      serving_size: num(serv) || 100,
      kcal: num(kcal), protein_g: num(prot), carbs_g: num(carb), fat_g: num(fat), fiber_g: num(fib),
      is_supplement: SUPPLEMENT_HINT.test(name)
    });
  }
  return out;
}

export const EXTENDED_FOODS: FoodTemplate[] = parseFoodTable(FOOD_DB_RAW);
