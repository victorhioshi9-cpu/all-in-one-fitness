/**
 * WeeklyCoachScreen.tsx — "Coach semanal"
 *  1) Puntaje y resumen de tu semana (comida, entreno, sueño, pasos, agua).
 *  2) Coach adaptativo: ajusta tus calorías según tu progreso REAL de peso y lo que comiste.
 *  3) Patrones entre tus datos (sueño ↔ comida, fin de semana, etc.).
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, RefreshControl } from "react-native";
import { useNavigation, useIsFocused } from "@react-navigation/native";
import { colors, spacing, radius } from "@/theme/colors";
import { useSettingsStore } from "@/store/settingsStore";
import { buildPlan } from "@/modules/plan/planEngine";
import { loadWeekly, type LoadedWeekly } from "./weeklyDataService";
import { composeWeeklyReport } from "./weeklyReport";
import { weightTrend, recommendAdjustment } from "./adaptiveCoach";

export const WeeklyCoachScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const focused = useIsFocused();
  const s = useSettingsStore();
  const [data, setData] = useState<LoadedWeekly | null>(null);
  const [loading, setLoading] = useState(true);
  const [applied, setApplied] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await loadWeekly()); } catch (e) { console.warn("[WeeklyCoach] carga falló:", e); } finally { setLoading(false); }
  }, []);
  useEffect(() => { if (focused) load(); }, [focused, load]);

  const complete = !!(s.heightCm && s.weightKg && s.ageYears && s.gender && s.goal && s.activityLevel);

  const plans = useMemo(() => {
    if (!complete) return null;
    const input = {
      weightKg: s.weightKg!, heightCm: s.heightCm!, ageYears: s.ageYears!, gender: s.gender!, goal: s.goal!,
      activityLevel: s.activityLevel!, experience: s.experience ?? "intermediate",
      bodyFatPct: s.bodyFatManualPct ?? s.bodyFatScalePct ?? null
    };
    return { base: buildPlan({ ...input, kcalAdjust: 0 }), current: buildPlan({ ...input, kcalAdjust: s.calorieAdjust ?? 0 }) };
  }, [complete, s.weightKg, s.heightCm, s.ageYears, s.gender, s.goal, s.activityLevel, s.experience, s.bodyFatManualPct, s.bodyFatScalePct, s.calorieAdjust]);

  const trend = useMemo(() => (data ? weightTrend(data.weightPoints) : null), [data]);

  const report = useMemo(() => {
    if (!data || !plans) return null;
    const cur = plans.current;
    return composeWeeklyReport({
      days: data.days, workouts: data.workouts, prs: data.prs,
      weightChangeKg: trend ? +trend.slopeKgPerWeek.toFixed(2) : null,
      targets: { kcal: cur.calories.target, protein: cur.macros.proteinG, steps: cur.stepsTarget, waterMl: cur.waterLiters * 1000, sleepH: 7.5, trainingDays: cur.training.daysPerWeek }
    });
  }, [data, plans, trend]);

  const advice = useMemo(() => {
    if (!data || !plans) return null;
    return recommendAdjustment({
      goal: s.goal!, gender: s.gender!, weightKg: trend?.latestKg ?? s.weightKg!, bmi: plans.base.bmi, bmr: plans.base.calories.bmr,
      baseTarget: plans.base.calories.target, currentAdjust: s.calorieAdjust ?? 0, trend, intake: data.intake14
    });
  }, [data, plans, trend, s.goal, s.gender, s.weightKg, s.calorieAdjust]);

  if (!complete) {
    return (
      <View style={st.center}>
        <Text style={st.h1}>Completa tu perfil</Text>
        <Text style={st.muted}>El coach necesita tus datos y objetivo.</Text>
        <Pressable style={st.btn} onPress={() => navigation.navigate("Profile")}><Text style={st.btnText}>Ir a Mi perfil</Text></Pressable>
      </View>
    );
  }
  if (loading && !data) return <View style={st.center}><ActivityIndicator color={colors.accent} /><Text style={st.muted}>Analizando tu semana…</Text></View>;
  if (!report || !advice || !plans) return <View style={st.center}><Text style={st.muted}>No se pudieron leer los datos.</Text></View>;

  const scoreColor = report.score >= 80 ? colors.ok : report.score >= 55 ? colors.accent : colors.error;
  const cur = s.calorieAdjust ?? 0;

  return (
    <ScrollView style={st.scroll} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 80 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.accent} />}>
      <Text style={st.h1}>Coach semanal</Text>

      {/* Puntaje */}
      <View style={st.scoreCard}>
        <Text style={[st.score, { color: scoreColor }]}>{report.score}</Text>
        <Text style={st.scoreLabel}>{report.scoreLabel}</Text>
        {report.parts.map((p) => (
          <View key={p.label} style={st.partRow}>
            <Text style={st.partLabel}>{p.label}</Text>
            <View style={st.barBg}><View style={[st.barFill, { width: `${Math.round(p.value * 100)}%`, backgroundColor: p.value >= 0.8 ? colors.ok : p.value >= 0.5 ? colors.accent : colors.error }]} /></View>
            <Text style={st.partPct}>{Math.round(p.value * 100)}</Text>
          </View>
        ))}
      </View>

      {/* Coach de calorías */}
      <Text style={st.h2}>Ajuste inteligente de calorías</Text>
      <View style={[st.card, advice.status === "adjust" && { borderColor: colors.accent }]}>
        <Text style={st.cardTitle}>{advice.title}</Text>
        <Text style={st.body}>{advice.message}</Text>
        {advice.reasons.map((r, i) => <Text key={i} style={st.reason}>• {r}</Text>)}
        <Text style={st.reason}>Objetivo actual: {plans.current.calories.target} kcal/día{cur !== 0 ? ` (ajuste ${cur > 0 ? "+" : ""}${cur})` : ""}</Text>
        {advice.status === "adjust" && (
          <Pressable style={st.btn} onPress={() => { s.setCalorieAdjust(advice.newAdjust); setApplied(`✓ Aplicado: ahora tu objetivo es ${Math.round(plans.base.calories.target + advice.newAdjust)} kcal/día`); }}>
            <Text style={st.btnText}>Aplicar {advice.step > 0 ? "+" : ""}{advice.step} kcal</Text>
          </Pressable>
        )}
        {cur !== 0 && (
          <Pressable style={st.btn2} onPress={() => { s.setCalorieAdjust(0); setApplied("Ajuste restablecido al plan original"); }}>
            <Text style={st.btn2Text}>Restablecer al plan original</Text>
          </Pressable>
        )}
        {applied && <Text style={st.ok}>{applied}</Text>}
      </View>

      {/* Logros / mejoras / patrones */}
      {report.wins.length > 0 && <Block title="Lo que hiciste bien" items={report.wins} />}
      {report.improve.length > 0 && <Block title="A mejorar" items={report.improve} />}
      <Block title="Patrones en tus datos" items={report.insights} />

      {/* Resumen numérico */}
      <Text style={st.h2}>Resumen de 7 días</Text>
      <View style={st.grid}>
        <Stat label="Kcal/día" v={report.stats.avgKcal !== null ? Math.round(report.stats.avgKcal).toLocaleString() : "—"} />
        <Stat label="Proteína" v={report.stats.avgProtein !== null ? `${Math.round(report.stats.avgProtein)} g` : "—"} />
        <Stat label="Pasos" v={report.stats.avgSteps !== null ? Math.round(report.stats.avgSteps).toLocaleString() : "—"} />
        <Stat label="Sueño" v={report.stats.avgSleep !== null ? `${report.stats.avgSleep.toFixed(1)} h` : "—"} />
        <Stat label="Agua" v={report.stats.avgWaterL !== null ? `${report.stats.avgWaterL.toFixed(1)} L` : "—"} />
        <Stat label="Entrenos" v={String(report.stats.workouts)} />
      </View>
      <Text style={st.foot}>Estimaciones basadas en tus registros; no sustituyen a un profesional de la salud. Cuantos más días registres, más preciso el coach.</Text>
    </ScrollView>
  );
};

const Block: React.FC<{ title: string; items: string[] }> = ({ title, items }) => (
  <View style={st.card}>
    <Text style={st.cardTitle}>{title}</Text>
    {items.map((t, i) => <Text key={i} style={st.body}>• {t}</Text>)}
  </View>
);
const Stat: React.FC<{ label: string; v: string }> = ({ label, v }) => (
  <View style={st.stat}><Text style={st.statV}>{v}</Text><Text style={st.statL}>{label}</Text></View>
);

const st = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center", padding: spacing.lg, gap: spacing.sm },
  h1: { color: colors.bright, fontSize: 24, fontFamily: "Inter-ExtraBold", marginBottom: spacing.md },
  h2: { color: colors.bright, fontSize: 17, fontFamily: "Inter-ExtraBold", marginTop: spacing.lg, marginBottom: spacing.sm },
  muted: { color: colors.textMuted, fontSize: 13 },
  scoreCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.dim, alignItems: "center" },
  score: { fontSize: 64, fontFamily: "Inter-ExtraBold" },
  scoreLabel: { color: colors.bright, fontSize: 16, fontFamily: "Inter-Bold", marginBottom: spacing.md },
  partRow: { flexDirection: "row", alignItems: "center", gap: 8, width: "100%", marginTop: 6 },
  partLabel: { color: colors.textMuted, fontSize: 12, width: 92 },
  barBg: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.bg, overflow: "hidden" },
  barFill: { height: 8, borderRadius: 4 },
  partPct: { color: colors.bright, fontSize: 12, width: 28, textAlign: "right" },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginTop: spacing.md, borderWidth: 1, borderColor: colors.dim },
  cardTitle: { color: colors.bright, fontSize: 15, fontFamily: "Inter-ExtraBold", marginBottom: 4 },
  body: { color: colors.bright, fontSize: 13, lineHeight: 19, marginTop: 3 },
  reason: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 4 },
  btn: { backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: "center", marginTop: spacing.md },
  btnText: { color: colors.bg, fontFamily: "Inter-ExtraBold", fontSize: 14 },
  btn2: { borderWidth: 1, borderColor: colors.dim, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: "center", marginTop: spacing.sm },
  btn2Text: { color: colors.bright, fontFamily: "Inter-Bold", fontSize: 12 },
  ok: { color: colors.ok, fontFamily: "Inter-Bold", marginTop: spacing.sm },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  stat: { width: "31%", backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, alignItems: "center", borderWidth: 1, borderColor: colors.dim },
  statV: { color: colors.bright, fontSize: 17, fontFamily: "Inter-ExtraBold" },
  statL: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  foot: { color: colors.dim, fontSize: 11, textAlign: "center", marginTop: spacing.lg, lineHeight: 16 }
});
