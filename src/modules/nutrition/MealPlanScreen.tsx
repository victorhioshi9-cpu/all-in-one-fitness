/**
 * MealPlanScreen.tsx — "Menú automático del día"
 * Arma un día completo (desayuno/almuerzo/snack/cena) con tus kcal y macros del plan,
 * usando la base de alimentos. Puedes cambiar cualquier alimento, pedir otro menú
 * y registrar una comida o el día entero en tu diario.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { colors, spacing, radius } from "@/theme/colors";
import { useSettingsStore } from "@/store/settingsStore";
import { buildPlan } from "@/modules/plan/planEngine";
import { ensurePreloadedFoods, getAllFoods, logFood, addWater } from "./foodRepo";
import type { ParserFood } from "./mealParser";
import { buildDayPlan, swapSlot, type DayPlan, type PlanItem, type Role } from "./mealPlanner";

const MEAL_EMOJI: Record<string, string> = { desayuno: "🌅", almuerzo: "🍽", cena: "🌙", snack: "🍎" };
const ROLE_LABEL: Record<Role, string> = { protein: "Proteína", carb: "Carbohidrato", veg: "Verdura", fat: "Grasa", fruit: "Fruta", dairy: "Lácteo" };

export const MealPlanScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const s = useSettingsStore();
  const [foods, setFoods] = useState<ParserFood[] | null>(null);
  const [mealsCount, setMealsCount] = useState<3 | 4 | 5>(4);
  const [vegetarian, setVegetarian] = useState(false);
  const [seed, setSeed] = useState(0);
  const [swaps, setSwaps] = useState<Array<[number, Role]>>([]);
  const [logged, setLogged] = useState<Record<string, boolean>>({});
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      await ensurePreloadedFoods();
      setFoods((await getAllFoods()) as unknown as ParserFood[]);
    })().catch((e) => setMsg("No se pudo cargar la base de alimentos: " + String(e?.message ?? e)));
  }, []);

  const targets = useMemo(() => {
    if (!s.heightCm || !s.weightKg || !s.ageYears || !s.gender || !s.goal || !s.activityLevel) return null;
    const p = buildPlan({
      weightKg: s.weightKg, heightCm: s.heightCm, ageYears: s.ageYears, gender: s.gender, goal: s.goal,
      activityLevel: s.activityLevel, experience: s.experience ?? "intermediate",
      bodyFatPct: s.bodyFatManualPct ?? s.bodyFatScalePct ?? null,
      kcalAdjust: s.calorieAdjust ?? 0
    });
    return { kcal: p.calories.target, protein: p.macros.proteinG, carbs: p.macros.carbsG, fat: p.macros.fatG, water: p.waterLiters, goalLabel: p.goalLabel };
  }, [s.heightCm, s.weightKg, s.ageYears, s.gender, s.goal, s.activityLevel, s.experience, s.bodyFatManualPct, s.bodyFatScalePct, s.calorieAdjust]);

  // Plan base (se recalcula con comidas / vegetariano / "otro menú") + cambios manuales encima
  const plan: DayPlan | null = useMemo(() => {
    if (!foods || !targets) return null;
    let p = buildDayPlan(foods, targets, { meals: mealsCount, vegetarian, seed });
    for (const [mi, role] of swaps) p = swapSlot(p, mi, role);
    return p;
  }, [foods, targets, mealsCount, vegetarian, seed, swaps]);

  const resetSwaps = () => { setSwaps([]); setLogged({}); };

  const logMeal = useCallback(async (mi: number) => {
    if (!plan) return;
    const m = plan.meals[mi];
    for (const it of m.items) await logFood({ foodId: it.food.id, grams: it.amount, mealName: m.meal });
    setLogged((l) => ({ ...l, [String(mi)]: true }));
  }, [plan]);

  const logAll = async () => {
    if (!plan) return;
    setMsg(null);
    try {
      for (let i = 0; i < plan.meals.length; i++) if (!logged[String(i)]) await logMeal(i);
      setMsg("✓ Día registrado en tu diario");
    } catch (e: any) { setMsg("No se pudo registrar: " + String(e?.message ?? e)); }
  };

  if (!targets) {
    return (
      <View style={st.center}>
        <Text style={st.h1}>Completa tu perfil</Text>
        <Text style={st.muted}>Necesito tus datos y objetivo para calcular tus calorías y macros.</Text>
        <Pressable style={st.btn} onPress={() => navigation.navigate("Profile")}><Text style={st.btnText}>Ir a Mi perfil</Text></Pressable>
      </View>
    );
  }
  if (!plan) return <View style={st.center}><ActivityIndicator color={colors.accent} /><Text style={st.muted}>{msg ?? "Armando tu menú…"}</Text></View>;

  const T = plan.totals;
  const dev = (a: number, b: number) => (b > 0 ? Math.round(((a - b) / b) * 100) : 0);

  return (
    <ScrollView style={st.scroll} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 100 }}>
      <Text style={st.h1}>🍽 Menú automático</Text>
      <Text style={st.muted}>Objetivo: {targets.goalLabel} · {targets.kcal} kcal · P {targets.protein} · C {targets.carbs} · G {targets.fat}</Text>

      <View style={st.row}>
        {([3, 4, 5] as const).map((n) => (
          <Pressable key={n} style={[st.chip, mealsCount === n && st.chipOn]} onPress={() => { setMealsCount(n); resetSwaps(); }}>
            <Text style={[st.chipText, mealsCount === n && { color: colors.bg }]}>{n} comidas</Text>
          </Pressable>
        ))}
        <Pressable style={[st.chip, vegetarian && st.chipOn]} onPress={() => { setVegetarian(!vegetarian); resetSwaps(); }}>
          <Text style={[st.chipText, vegetarian && { color: colors.bg }]}>🥦 Vegetariano</Text>
        </Pressable>
      </View>

      <View style={st.totals}>
        <Text style={st.totalKcal}>{Math.round(T.kcal)} kcal</Text>
        <Text style={st.muted}>
          P {Math.round(T.protein)} g ({dev(T.protein, targets.protein) >= 0 ? "+" : ""}{dev(T.protein, targets.protein)}%) · C {Math.round(T.carbs)} g · G {Math.round(T.fat)} g
        </Text>
        <Text style={st.muted}>💧 Agua: {targets.water} L</Text>
      </View>

      {plan.meals.map((m, mi) => (
        <View key={mi} style={st.card}>
          <View style={st.cardHead}>
            <Text style={st.mealTitle}>{MEAL_EMOJI[m.meal]} {m.meal.toUpperCase()}</Text>
            <Text style={st.muted}>{Math.round(m.items.reduce((a, i) => a + i.kcal, 0))} kcal</Text>
          </View>
          {m.items.map((it: PlanItem, k: number) => {
            const slot = m.slots.find((sl) => sl.role === it.role);
            return (
              <View key={k} style={st.item}>
                <View style={{ flex: 1 }}>
                  <Text style={st.itemName}>{it.food.name}</Text>
                  <Text style={st.itemMeta}>
                    {ROLE_LABEL[it.role]} · {it.amount}{it.food.serving_unit === "unidad" ? " unid" : it.food.serving_unit} · {Math.round(it.kcal)} kcal · P {Math.round(it.protein_g)}
                  </Text>
                </View>
                {slot && slot.options.length > 1 && (
                  <Pressable hitSlop={8} onPress={() => setSwaps((p) => [...p, [mi, it.role]])}>
                    <Text style={st.swap}>🔄</Text>
                  </Pressable>
                )}
              </View>
            );
          })}
          <Pressable style={[st.btn2, logged[String(mi)] && { opacity: 0.5 }]} disabled={!!logged[String(mi)]} onPress={() => logMeal(mi).catch((e) => setMsg(String(e?.message ?? e)))}>
            <Text style={st.btn2Text}>{logged[String(mi)] ? "✓ Registrada" : "Registrar esta comida"}</Text>
          </Pressable>
        </View>
      ))}

      {msg && <Text style={st.ok}>{msg}</Text>}
      <Pressable style={st.btn} onPress={logAll}><Text style={st.btnText}>Registrar todo el día</Text></Pressable>
      <Pressable style={st.btn3} onPress={() => { setSeed((x) => x + 1); resetSwaps(); }}><Text style={st.btn3Text}>🎲 Otro menú</Text></Pressable>
      <Pressable style={st.btn3} onPress={() => addWater(Math.round(targets.water * 1000)).then(() => setMsg(`💧 ${targets.water} L añadidos a tu agua`)).catch(() => {})}>
        <Text style={st.btn3Text}>💧 Marcar mi meta de agua ({targets.water} L)</Text>
      </Pressable>
      <Text style={st.foot}>
        Menú sugerido con tu base de alimentos para llegar a tus calorías; los valores son aproximados. Cambia cualquier alimento con 🔄. No sustituye a un nutricionista.
      </Text>
    </ScrollView>
  );
};

const st = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center", padding: spacing.lg, gap: spacing.sm },
  h1: { color: colors.bright, fontSize: 24, fontFamily: "Inter-ExtraBold" },
  muted: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 2 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginVertical: spacing.md },
  chip: { borderWidth: 1, borderColor: colors.dim, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 7 },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.bright, fontFamily: "Inter-Bold", fontSize: 12 },
  totals: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, alignItems: "center", borderWidth: 1, borderColor: colors.accent, marginBottom: spacing.md },
  totalKcal: { color: colors.accent, fontSize: 28, fontFamily: "Inter-ExtraBold" },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.md, borderWidth: 1, borderColor: colors.dim },
  cardHead: { flexDirection: "row", justifyContent: "space-between", marginBottom: spacing.sm },
  mealTitle: { color: colors.accent, fontSize: 13, fontFamily: "Inter-ExtraBold", letterSpacing: 1 },
  item: { flexDirection: "row", alignItems: "center", paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.dim },
  itemName: { color: colors.bright, fontSize: 14, fontFamily: "Inter-Bold" },
  itemMeta: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  swap: { fontSize: 20, paddingHorizontal: 6 },
  btn: { backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: "center", marginTop: spacing.sm },
  btnText: { color: colors.bg, fontFamily: "Inter-ExtraBold", fontSize: 15 },
  btn2: { borderWidth: 1, borderColor: colors.accent, borderRadius: radius.md, paddingVertical: 8, alignItems: "center", marginTop: spacing.sm },
  btn2Text: { color: colors.accent, fontFamily: "Inter-Bold", fontSize: 13 },
  btn3: { borderWidth: 1, borderColor: colors.dim, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: "center", marginTop: spacing.sm },
  btn3Text: { color: colors.bright, fontFamily: "Inter-Bold" },
  ok: { color: colors.ok, fontFamily: "Inter-Bold", marginTop: spacing.sm, textAlign: "center" },
  foot: { color: colors.dim, fontSize: 11, textAlign: "center", marginTop: spacing.lg, lineHeight: 16 }
});
