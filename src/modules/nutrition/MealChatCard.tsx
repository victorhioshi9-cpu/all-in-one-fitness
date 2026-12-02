/**
 * MealChatCard.tsx — "Cuéntame qué comiste"
 * ----------------------------------------------------------------------------
 * El usuario escribe (o dicta con el micrófono del teclado) lo que comió y bebió:
 *   "250gr de arroz, 150g de papa sancochada, 300gr de verduras, agua 3 litros.
 *    En la cena 200g de pollo y 2 huevos"
 * La app interpreta el texto, calcula kcal/macros con su base de alimentos,
 * muestra una vista previa EDITABLE y, al confirmar, lo añade al día
 * (comidas → nutrition_logs, agua → hydration_logs).
 */
import React, { useMemo, useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet, Keyboard } from "react-native";
import { colors, spacing, radius } from "@/theme/colors";
import { logFood, addWater, type FoodRow } from "./foodRepo";
import { FoodFinderModal } from "./FoodFinderModal";
import { parseMealText, recompute, type ParsedItem, type MealName, type ParserFood } from "./mealParser";

const MEALS: MealName[] = ["desayuno", "almuerzo", "cena", "snack"];
const MEAL_EMOJI: Record<MealName, string> = { desayuno: "🌅", almuerzo: "🍽", cena: "🌙", snack: "🍎" };

interface Props {
  foods: FoodRow[];
  /** Se llama tras guardar para refrescar el día. */
  onLogged: () => void;
}

export const MealChatCard: React.FC<Props> = ({ foods, onLogged }) => {
  const [text, setText] = useState("");
  const [items, setItems] = useState<ParsedItem[] | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [finderFor, setFinderFor] = useState<ParsedItem | null>(null);

  const calculate = () => {
    Keyboard.dismiss();
    setDone(null);
    const r = parseMealText(text, foods as unknown as ParserFood[]);
    setItems(r.items);
    setExpanded(null);
  };

  const totals = useMemo(() => {
    const t = { kcal: 0, p: 0, c: 0, f: 0, water: 0 };
    (items ?? []).forEach((i) => {
      t.kcal += i.kcal; t.p += i.protein_g; t.c += i.carbs_g; t.f += i.fat_g; t.water += i.kind === "water" ? i.ml : 0;
    });
    return t;
  }, [items]);

  const update = (key: string, fn: (i: ParsedItem) => ParsedItem) =>
    setItems((prev) => (prev ?? []).map((i) => (i.key === key ? fn(i) : i)));
  const remove = (key: string) => setItems((prev) => (prev ?? []).filter((i) => i.key !== key));

  const setAmount = (it: ParsedItem, raw: string) => {
    const n = parseFloat(raw.replace(",", "."));
    const v = Number.isFinite(n) && n >= 0 ? n : 0;
    if (it.kind === "water") {
      update(it.key, (i) => ({ ...i, ml: v, amount: v, amountLabel: v >= 1000 ? `${Math.round(v / 100) / 10} L` : `${Math.round(v)} ml` }));
    } else if (it.food) {
      update(it.key, (i) => recompute(i, i.food!, v));
    }
  };

  const swapFood = (it: ParsedItem, f: ParserFood) => {
    // Si cambia entre "g/ml" y "unidad" se parte de la porción estándar del nuevo alimento.
    const sameClass = (it.food?.serving_unit === "unidad") === (f.serving_unit === "unidad");
    const amount = sameClass ? it.amount : f.serving_unit === "unidad" ? 1 : f.serving_size;
    update(it.key, (i) => recompute({ ...i, estimated: sameClass ? i.estimated : true }, f, amount));
    setExpanded(null);
  };

  /** Alimento elegido en el buscador/creador para un item (no encontrado o a cambiar). */
  const applyFound = (it: ParsedItem, f: FoodRow) => {
    const pf = f as unknown as ParserFood;
    const hint = it.amount > 0 && pf.serving_unit !== "unidad" ? it.amount : pf.serving_unit === "unidad" ? 1 : pf.serving_size;
    update(it.key, (i) => recompute({ ...i, candidates: [pf, ...i.candidates.filter((c) => c.id !== pf.id)].slice(0, 4), estimated: !(it.amount > 0) }, pf, hint));
    setFinderFor(null);
    setExpanded(null);
  };

  const cycleMeal = (it: ParsedItem) =>
    update(it.key, (i) => ({ ...i, meal: MEALS[(MEALS.indexOf(i.meal) + 1) % MEALS.length] }));

  const confirm = async () => {
    if (!items) return;
    setSaving(true);
    try {
      let kcal = 0, water = 0, n = 0;
      for (const it of items) {
        if (it.kind === "water" && it.ml > 0) { await addWater(Math.round(it.ml)); water += it.ml; }
        else if (it.kind === "food" && it.food && it.amount > 0) {
          await logFood({ foodId: it.food.id, grams: it.amount, mealName: it.meal });
          kcal += it.kcal; n++;
        }
      }
      setDone(`✓ Añadido: ${n} alimento${n === 1 ? "" : "s"} · ${Math.round(kcal)} kcal${water > 0 ? ` · ${Math.round(water)} ml de agua` : ""}`);
      setItems(null);
      setText("");
      onLogged();
    } catch (e) {
      console.warn("[MealChatCard] guardar falló:", e);
      setDone("No se pudo guardar. Inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  const valid = (items ?? []).filter((i) => (i.kind === "water" ? i.ml > 0 : !!i.food && i.amount > 0));
  const grouped = MEALS.map((m) => ({ meal: m, rows: (items ?? []).filter((i) => i.kind === "food" && i.meal === m) }))
    .filter((g) => g.rows.length > 0);
  const waterRows = (items ?? []).filter((i) => i.kind === "water");

  return (
    <View style={styles.card}>
      <Text style={styles.title}>💬 Cuéntame qué comiste</Text>
      <Text style={styles.sub}>
        Escribe o dicta (🎤 del teclado) todo lo del día: comidas, cantidades y agua. Yo calculo las kcal.
      </Text>
      <TextInput
        style={styles.input}
        multiline
        value={text}
        onChangeText={(t) => { setText(t); setDone(null); }}
        placeholder={"Ej: Hoy comí 250g de arroz, 150g de papa sancochada, 300g de verduras, agua 3 litros. En la cena 200g de pollo y 2 huevos"}
        placeholderTextColor={colors.dim}
      />
      <Pressable style={[styles.btn, !text.trim() && { opacity: 0.4 }]} disabled={!text.trim()} onPress={calculate}>
        <Text style={styles.btnText}>Calcular</Text>
      </Pressable>
      {done && <Text style={styles.done}>{done}</Text>}

      {items && (
        <View style={{ marginTop: spacing.md }}>
          {items.length === 0 && (
            <Text style={styles.warn}>No entendí ningún alimento. Prueba con cantidad y nombre, p. ej. "200g de pollo".</Text>
          )}

          {grouped.map((g) => (
            <View key={g.meal} style={{ marginBottom: spacing.sm }}>
              <Text style={styles.mealTitle}>{MEAL_EMOJI[g.meal]} {g.meal.toUpperCase()}</Text>
              {g.rows.map((it) => (
                <View key={it.key} style={styles.row}>
                  <View style={styles.rowTop}>
                    <Pressable style={{ flex: 1 }} onPress={() => (it.food ? setExpanded(expanded === it.key ? null : it.key) : setFinderFor(it))}>
                      {it.unmatched || !it.food ? (
                        <>
                          <Text style={styles.unmatched}>❓ No encontré "{it.raw}"</Text>
                          <Text style={styles.change}>Toca para buscar online o crearlo</Text>
                        </>
                      ) : (
                        <Text style={styles.name}>{it.food.name} <Text style={styles.change}>· cambiar</Text></Text>
                      )}
                      {it.food && (
                        <Text style={styles.meta}>
                          {Math.round(it.kcal)} kcal · P {Math.round(it.protein_g)} · C {Math.round(it.carbs_g)} · G {Math.round(it.fat_g)}
                          {it.estimated ? "  · cantidad estimada" : ""}
                        </Text>
                      )}
                    </Pressable>
                    {it.food && (
                      <View style={styles.amountBox}>
                        <TextInput
                          style={styles.amountInput}
                          keyboardType="decimal-pad"
                          defaultValue={String(it.amount)}
                          key={`${it.key}-${it.food.id}-${it.amount}`}
                          onEndEditing={(e) => setAmount(it, e.nativeEvent.text)}
                        />
                        <Text style={styles.unit}>{it.food.serving_unit === "unidad" ? "unid" : it.food.serving_unit}</Text>
                      </View>
                    )}
                    <Pressable onPress={() => cycleMeal(it)} style={styles.mealChip}><Text style={styles.mealChipText}>{MEAL_EMOJI[it.meal]}</Text></Pressable>
                    <Pressable onPress={() => remove(it.key)} hitSlop={8}><Text style={styles.x}>✕</Text></Pressable>
                  </View>
                  {expanded === it.key && (
                    <View style={styles.chips}>
                      {(it.candidates.length ? it.candidates : []).map((c) => (
                        <Pressable key={c.id} style={[styles.chip, it.food?.id === c.id && styles.chipOn]} onPress={() => swapFood(it, c)}>
                          <Text style={[styles.chipText, it.food?.id === c.id && { color: colors.bg }]}>{c.name}</Text>
                        </Pressable>
                      ))}
                      <Pressable style={styles.chip} onPress={() => setFinderFor(it)}>
                        <Text style={styles.chipText}>🔍 Buscar otro…</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              ))}
            </View>
          ))}

          {waterRows.map((it) => (
            <View key={it.key} style={styles.row}>
              <View style={styles.rowTop}>
                <Text style={[styles.name, { flex: 1 }]}>💧 Agua{it.estimated ? "  (cantidad estimada)" : ""}</Text>
                <View style={styles.amountBox}>
                  <TextInput
                    style={styles.amountInput} keyboardType="decimal-pad" defaultValue={String(Math.round(it.ml))}
                    key={`${it.key}-${it.ml}`} onEndEditing={(e) => setAmount(it, e.nativeEvent.text)}
                  />
                  <Text style={styles.unit}>ml</Text>
                </View>
                <Pressable onPress={() => remove(it.key)} hitSlop={8}><Text style={styles.x}>✕</Text></Pressable>
              </View>
            </View>
          ))}

          {valid.length > 0 && (
            <View style={styles.totals}>
              <Text style={styles.totalKcal}>{Math.round(totals.kcal)} kcal</Text>
              <Text style={styles.meta}>
                P {Math.round(totals.p)} g · C {Math.round(totals.c)} g · G {Math.round(totals.f)} g
                {totals.water > 0 ? ` · 💧 ${Math.round(totals.water)} ml` : ""}
              </Text>
            </View>
          )}

          <View style={styles.actions}>
            <Pressable style={[styles.btn, { flex: 1 }, (valid.length === 0 || saving) && { opacity: 0.4 }]} disabled={valid.length === 0 || saving} onPress={confirm}>
              <Text style={styles.btnText}>{saving ? "Guardando…" : "Añadir a mi día"}</Text>
            </Pressable>
            <Pressable style={[styles.btn2]} onPress={() => setItems(null)}><Text style={styles.btn2Text}>Cancelar</Text></Pressable>
          </View>
          <Text style={styles.foot}>
            Toca el nombre para cambiar de alimento, edita la cantidad o el icono de comida. Los valores son aproximados.
          </Text>
        </View>
      )}

      <FoodFinderModal
        visible={!!finderFor}
        initialQuery={finderFor?.raw.replace(/[0-9.,]+\s*(kg|gr|g|ml|l|litros?)?/gi, "").replace(/\b(de|del)\b/gi, "").trim() ?? ""}
        onClose={() => setFinderFor(null)}
        onPick={(f) => finderFor && applyFound(finderFor, f)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, margin: spacing.lg, marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.accent },
  title: { color: colors.bright, fontSize: 16, fontFamily: "Inter-ExtraBold" },
  sub: { color: colors.textMuted, fontSize: 12, marginTop: 4, marginBottom: spacing.sm, lineHeight: 17 },
  input: { backgroundColor: colors.bg, color: colors.bright, borderRadius: radius.md, borderWidth: 1, borderColor: colors.dim, padding: spacing.md, minHeight: 84, textAlignVertical: "top", fontSize: 14 },
  btn: { backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: "center", marginTop: spacing.sm },
  btnText: { color: colors.bg, fontFamily: "Inter-ExtraBold", fontSize: 14 },
  btn2: { borderRadius: radius.md, paddingVertical: spacing.md, paddingHorizontal: spacing.lg, alignItems: "center", marginTop: spacing.sm, borderWidth: 1, borderColor: colors.dim },
  btn2Text: { color: colors.bright, fontFamily: "Inter-Bold" },
  actions: { flexDirection: "row", gap: spacing.sm },
  done: { color: colors.ok, fontSize: 13, fontFamily: "Inter-Bold", marginTop: spacing.sm },
  warn: { color: colors.error, fontSize: 12 },
  mealTitle: { color: colors.accent, fontSize: 12, fontFamily: "Inter-ExtraBold", letterSpacing: 1, marginBottom: 4 },
  row: { backgroundColor: colors.bg, borderRadius: radius.md, padding: spacing.sm, marginBottom: 6, borderWidth: 1, borderColor: colors.dim },
  rowTop: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  name: { color: colors.bright, fontSize: 13, fontFamily: "Inter-Bold" },
  change: { color: colors.accent, fontSize: 11, fontFamily: "Inter-SemiBold" },
  unmatched: { color: colors.error, fontSize: 13, fontFamily: "Inter-Bold" },
  meta: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  amountBox: { flexDirection: "row", alignItems: "center", gap: 3 },
  amountInput: { color: colors.bright, borderWidth: 1, borderColor: colors.dim, borderRadius: radius.sm, minWidth: 54, paddingVertical: 4, paddingHorizontal: 6, textAlign: "right", fontSize: 13 },
  unit: { color: colors.textMuted, fontSize: 11 },
  mealChip: { paddingHorizontal: 4 },
  mealChipText: { fontSize: 18 },
  x: { color: colors.error, fontSize: 16, fontFamily: "Inter-ExtraBold", paddingHorizontal: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: spacing.sm },
  chip: { borderWidth: 1, borderColor: colors.dim, borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 5 },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.bright, fontSize: 12 },
  totals: { alignItems: "center", marginVertical: spacing.sm },
  totalKcal: { color: colors.accent, fontSize: 26, fontFamily: "Inter-ExtraBold" },
  foot: { color: colors.dim, fontSize: 11, marginTop: spacing.sm, textAlign: "center", lineHeight: 16 }
});
