/**
 * FoodFinderModal.tsx — Buscar, crear, armar recetas e importar alimentos.
 *   🔍 Buscar   : base local (sin tildes) + botón "Buscar online" (Open Food Facts y USDA).
 *   ➕ Crear    : alimento propio con sus macros por 100 g / por unidad.
 *   🍳 Receta   : varios ingredientes con gramos → un alimento con macros calculados.
 *   📥 Importar : pegar una tabla CSV (nombre, kcal, proteína, carbohidratos, grasa, fibra).
 * Al elegir/crear algo se llama onPick(alimento) con el FoodRow ya guardado en la base local.
 */
import React, { useEffect, useState } from "react";
import { Modal, View, Text, TextInput, Pressable, ScrollView, StyleSheet, ActivityIndicator } from "react-native";
import { colors, spacing, radius } from "@/theme/colors";
import {
  searchFoodsSmart, createFood, createRecipe, importFoodsCsv, type FoodRow
} from "./foodRepo";
import { searchOnline, type OnlineFood } from "./onlineFoodSearch";

type Tab = "search" | "create" | "recipe" | "import";

interface Props {
  visible: boolean;
  initialQuery?: string;
  onClose: () => void;
  onPick: (food: FoodRow) => void;
}

export const FoodFinderModal: React.FC<Props> = ({ visible, initialQuery = "", onClose, onPick }) => {
  const [tab, setTab] = useState<Tab>("search");
  const [query, setQuery] = useState(initialQuery);
  const [local, setLocal] = useState<FoodRow[]>([]);
  const [online, setOnline] = useState<OnlineFood[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // --- crear ---
  const [f, setF] = useState({ name: "", unit: "g" as "g" | "ml" | "unidad", serving: "100", kcal: "", p: "", c: "", g: "", fib: "" });
  // --- receta ---
  const [rName, setRName] = useState("");
  const [rServings, setRServings] = useState("1");
  const [rIngs, setRIngs] = useState<Array<{ food: FoodRow; grams: string }>>([]);
  // --- importar ---
  const [csv, setCsv] = useState("");

  useEffect(() => {
    if (visible) { setQuery(initialQuery); setTab("search"); setOnline([]); setMsg(null); setF((x) => ({ ...x, name: initialQuery })); }
  }, [visible, initialQuery]);

  useEffect(() => {
    let alive = true;
    if (query.trim().length < 2) { setLocal([]); return; }
    searchFoodsSmart(query).then((r) => { if (alive) setLocal(r); }).catch(() => {});
    return () => { alive = false; };
  }, [query]);

  const doOnline = async () => {
    if (query.trim().length < 2) return;
    setLoading(true); setMsg(null);
    try {
      const { foods, errors } = await searchOnline(query.trim());
      setOnline(foods);
      if (foods.length === 0) setMsg(errors.length ? `Sin resultados (${errors.join(" · ")}). ¿Tienes internet?` : "Sin resultados online.");
    } finally { setLoading(false); }
  };

  const pickOnline = async (o: OnlineFood) => {
    try {
      const row = await createFood({
        name: o.brand ? `${o.name} (${o.brand})` : o.name, barcode: o.barcode ?? null,
        serving_unit: "g", serving_size: 100, kcal: o.kcal, protein_g: o.protein_g, carbs_g: o.carbs_g,
        fat_g: o.fat_g, fiber_g: o.fiber_g, source: o.source
      });
      onPick(row);
    } catch (e: any) { setMsg(String(e?.message ?? e)); }
  };

  const num = (s: string) => { const v = parseFloat(String(s).replace(",", ".")); return Number.isFinite(v) ? v : 0; };

  const saveFood = async () => {
    if (!f.name.trim() || !f.kcal.trim()) { setMsg("Pon al menos el nombre y las kcal."); return; }
    try {
      const row = await createFood({
        name: f.name, serving_unit: f.unit, serving_size: num(f.serving) || (f.unit === "unidad" ? 1 : 100),
        kcal: num(f.kcal), protein_g: num(f.p), carbs_g: num(f.c), fat_g: num(f.g), fiber_g: num(f.fib), source: "custom"
      });
      onPick(row);
    } catch (e: any) { setMsg(String(e?.message ?? e)); }
  };

  const saveRecipe = async () => {
    if (!rName.trim() || rIngs.length === 0) { setMsg("Pon nombre y al menos un ingrediente."); return; }
    try {
      const row = await createRecipe(rName, rIngs.map((i) => ({ foodId: i.food.id, grams: num(i.grams) })), Math.max(1, Math.round(num(rServings) || 1)));
      onPick(row);
    } catch (e: any) { setMsg(String(e?.message ?? e)); }
  };

  const doImport = async () => {
    try {
      const r = await importFoodsCsv(csv);
      setMsg(`✓ Importados ${r.added} alimentos (${r.skipped} omitidos o repetidos).`);
      if (r.added > 0) setCsv("");
    } catch (e: any) { setMsg("Error al importar: " + String(e?.message ?? e)); }
  };

  const TABS: Array<[Tab, string]> = [["search", "🔍 Buscar"], ["create", "➕ Crear"], ["recipe", "🍳 Receta"], ["import", "📥 Importar"]];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={s.wrap}>
        <View style={s.header}>
          <Pressable onPress={onClose} hitSlop={12}><Text style={s.close}>‹ Cerrar</Text></Pressable>
          <Text style={s.title}>Más alimentos</Text>
          <View style={{ width: 60 }} />
        </View>
        <View style={s.tabs}>
          {TABS.map(([t, label]) => (
            <Pressable key={t} style={[s.tab, tab === t && s.tabOn]} onPress={() => { setTab(t); setMsg(null); }}>
              <Text style={[s.tabText, tab === t && { color: colors.bg }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {msg && <Text style={s.msg}>{msg}</Text>}

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.lg, paddingBottom: 80 }}>
          {/* ---------------- BUSCAR ---------------- */}
          {(tab === "search" || tab === "recipe") && (
            <TextInput
              style={s.input} value={query} onChangeText={setQuery} autoFocus={tab === "search"}
              placeholder={tab === "recipe" ? "Busca un ingrediente para añadir…" : "Ej: tallarines, galleta, aguaymanto…"}
              placeholderTextColor={colors.dim}
            />
          )}

          {tab === "search" && (
            <>
              {local.map((it) => (
                <Pressable key={it.id} style={s.item} onPress={() => onPick(it)}>
                  <Text style={s.itemName}>{it.name}{it.source === "custom" ? "  ⭐" : ""}</Text>
                  <Text style={s.itemMeta}>{it.kcal} kcal · {it.protein_g}P · {it.carbs_g}C · {it.fat_g}G {it.serving_unit === "unidad" ? "/ unidad" : `/ 100${it.serving_unit}`}</Text>
                </Pressable>
              ))}
              {query.trim().length >= 2 && local.length === 0 && <Text style={s.hint}>No está en tu base local.</Text>}
              <Pressable style={[s.btn, query.trim().length < 2 && { opacity: 0.4 }]} onPress={doOnline} disabled={loading || query.trim().length < 2}>
                {loading ? <ActivityIndicator color={colors.bg} /> : <Text style={s.btnText}>🌐 Buscar online (Open Food Facts + USDA)</Text>}
              </Pressable>
              {online.length > 0 && <Text style={s.section}>Resultados online · toca para guardar en tu base</Text>}
              {online.map((o, i) => (
                <Pressable key={o.source + o.externalId + i} style={s.item} onPress={() => pickOnline(o)}>
                  <Text style={s.itemName}>{o.name}{o.brand ? ` · ${o.brand}` : ""}</Text>
                  <Text style={s.itemMeta}>
                    {o.source === "usda" ? "USDA" : "OFF"} · {o.kcal} kcal · {Math.round(o.protein_g)}P · {Math.round(o.carbs_g)}C · {Math.round(o.fat_g)}G / 100g
                  </Text>
                </Pressable>
              ))}
              <Pressable style={s.btn2} onPress={() => { setF((x) => ({ ...x, name: query })); setTab("create"); }}>
                <Text style={s.btn2Text}>➕ No lo encuentro: crearlo yo</Text>
              </Pressable>
            </>
          )}

          {/* ---------------- CREAR ---------------- */}
          {tab === "create" && (
            <>
              <Text style={s.label}>Nombre</Text>
              <TextInput style={s.input} value={f.name} onChangeText={(v) => setF({ ...f, name: v })} placeholder="Ej: Pan de mi panadería" placeholderTextColor={colors.dim} />
              <Text style={s.label}>Se mide en</Text>
              <View style={s.row}>
                {(["g", "ml", "unidad"] as const).map((u) => (
                  <Pressable key={u} style={[s.chip, f.unit === u && s.chipOn]} onPress={() => setF({ ...f, unit: u, serving: u === "unidad" ? "1" : "100" })}>
                    <Text style={[s.chipText, f.unit === u && { color: colors.bg }]}>{u}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={s.hint}>Valores {f.unit === "unidad" ? "por 1 unidad" : `por 100 ${f.unit}`} (mira la etiqueta)</Text>
              {([["kcal", "Calorías (kcal)"], ["p", "Proteína (g)"], ["c", "Carbohidratos (g)"], ["g", "Grasa (g)"], ["fib", "Fibra (g)"]] as const).map(([k, label]) => (
                <View key={k}>
                  <Text style={s.label}>{label}</Text>
                  <TextInput style={s.input} keyboardType="decimal-pad" value={(f as any)[k]} onChangeText={(v) => setF({ ...f, [k]: v })} placeholder="0" placeholderTextColor={colors.dim} />
                </View>
              ))}
              <Text style={s.label}>Porción habitual ({f.unit === "unidad" ? "unidades" : f.unit})</Text>
              <TextInput style={s.input} keyboardType="decimal-pad" value={f.serving} onChangeText={(v) => setF({ ...f, serving: v })} />
              <Pressable style={s.btn} onPress={saveFood}><Text style={s.btnText}>Guardar alimento</Text></Pressable>
            </>
          )}

          {/* ---------------- RECETA ---------------- */}
          {tab === "recipe" && (
            <>
              <Text style={s.label}>Nombre de la receta</Text>
              <TextInput style={s.input} value={rName} onChangeText={setRName} placeholder="Ej: Mi lomo saltado" placeholderTextColor={colors.dim} />
              <Text style={s.label}>Porciones que rinde</Text>
              <TextInput style={s.input} keyboardType="number-pad" value={rServings} onChangeText={setRServings} />
              {query.trim().length >= 2 && local.slice(0, 6).map((it) => (
                <Pressable key={it.id} style={s.item} onPress={() => { setRIngs((p) => [...p, { food: it, grams: it.serving_unit === "unidad" ? "1" : String(it.serving_size || 100) }]); setQuery(""); }}>
                  <Text style={s.itemName}>＋ {it.name}</Text>
                </Pressable>
              ))}
              <Text style={s.section}>Ingredientes ({rIngs.length})</Text>
              {rIngs.map((ing, i) => (
                <View key={i} style={[s.item, { flexDirection: "row", alignItems: "center", gap: 8 }]}>
                  <Text style={[s.itemName, { flex: 1 }]}>{ing.food.name}</Text>
                  <TextInput style={s.small} keyboardType="decimal-pad" value={ing.grams}
                    onChangeText={(v) => setRIngs((p) => p.map((x, j) => (j === i ? { ...x, grams: v } : x)))} />
                  <Text style={s.itemMeta}>{ing.food.serving_unit === "unidad" ? "unid" : ing.food.serving_unit}</Text>
                  <Pressable onPress={() => setRIngs((p) => p.filter((_, j) => j !== i))}><Text style={{ color: colors.error, fontFamily: "Inter-ExtraBold" }}>✕</Text></Pressable>
                </View>
              ))}
              <Pressable style={s.btn} onPress={saveRecipe}><Text style={s.btnText}>Guardar receta</Text></Pressable>
              <Text style={s.hint}>Se guarda como un alimento con los macros calculados: luego puedes decir "1 porción de mi lomo saltado" o buscarlo.</Text>
            </>
          )}

          {/* ---------------- IMPORTAR ---------------- */}
          {tab === "import" && (
            <>
              <Text style={s.hint}>
                Pega una tabla (Excel/CSV) con una fila por alimento y valores por 100 g:{"\n"}
                nombre; kcal; proteína; carbohidratos; grasa; fibra{"\n"}
                Ej: Pan integral; 247; 13; 41; 3.4; 7{"\n"}
                Sirve, por ejemplo, para cargar la tabla de composición de alimentos del INS/CENAN.
              </Text>
              <TextInput style={[s.input, { minHeight: 160, textAlignVertical: "top" }]} multiline value={csv} onChangeText={setCsv} placeholder="Pega aquí tu tabla…" placeholderTextColor={colors.dim} />
              <Pressable style={[s.btn, !csv.trim() && { opacity: 0.4 }]} disabled={!csv.trim()} onPress={doImport}>
                <Text style={s.btnText}>Importar</Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
};

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.bg, paddingTop: 44 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  close: { color: colors.accent, fontSize: 15, fontFamily: "Inter-Bold" },
  title: { color: colors.bright, fontSize: 17, fontFamily: "Inter-ExtraBold" },
  tabs: { flexDirection: "row", gap: 6, paddingHorizontal: spacing.lg },
  tab: { flex: 1, paddingVertical: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.dim, alignItems: "center" },
  tabOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  tabText: { color: colors.bright, fontSize: 11, fontFamily: "Inter-Bold" },
  msg: { color: colors.accent, fontSize: 12, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  input: { backgroundColor: colors.surface, color: colors.bright, borderRadius: radius.md, borderWidth: 1, borderColor: colors.dim, padding: spacing.md, fontSize: 14, marginBottom: spacing.sm },
  small: { backgroundColor: colors.bg, color: colors.bright, borderWidth: 1, borderColor: colors.dim, borderRadius: radius.sm, minWidth: 56, padding: 4, textAlign: "right" },
  label: { color: colors.textMuted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 },
  hint: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginVertical: spacing.sm },
  section: { color: colors.accent, fontSize: 12, fontFamily: "Inter-ExtraBold", marginTop: spacing.md, marginBottom: 4 },
  item: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.dim, padding: spacing.md, marginBottom: 6 },
  itemName: { color: colors.bright, fontSize: 14, fontFamily: "Inter-Bold" },
  itemMeta: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  btn: { backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: "center", marginTop: spacing.md },
  btnText: { color: colors.bg, fontFamily: "Inter-ExtraBold", fontSize: 14 },
  btn2: { borderWidth: 1, borderColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: "center", marginTop: spacing.sm },
  btn2Text: { color: colors.accent, fontFamily: "Inter-Bold" },
  row: { flexDirection: "row", gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.dim, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 8 },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.bright, fontFamily: "Inter-Bold" }
});
