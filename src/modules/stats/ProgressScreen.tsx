/**
 * ProgressScreen.tsx - Progreso a lo largo del tiempo.
 * Resumen en texto, tarjetas con variación, gráficas (volumen, músculos, pasos,
 * sueño, peso), "hace 30 días vs hoy" y comparador de fotos.
 */
import React, { useMemo, useState } from "react";
import { View, Text, ScrollView, StyleSheet, RefreshControl, Pressable, useWindowDimensions } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { colors, radius, spacing, type } from "@/theme/colors";
import { Card, SectionHeader, Chip } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { BarChart, LineChart, HBarList, DeltaPill } from "@/components/charts";
import { useStats } from "./useStats";
import { addDays, dayLetter, shortDate, lastNDays } from "./days";
import { dailyVolume, muscleVolume, periodStats, pctDelta, weeklyBuckets, weightNear } from "./aggregate";
import { buildSummary } from "./summary";
import { PhotoCompare } from "./PhotoCompare";
import { useSettingsStore } from "@/store/settingsStore";
import { recommendWeight } from "@/modules/measurements/bodyCalc";
import { MUSCLE_LABEL, type MuscleId } from "@/modules/muscles/muscles";
import { parseLocalISO } from "@/modules/intelligence/dateUtils";
import { GhostCard } from "@/modules/avatar/GhostCard";

type Range = "week" | "month";

export const ProgressScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { width } = useWindowDimensions();
  const { bundle, loading, refresh } = useStats();
  const [range, setRange] = useState<Range>("week");
  const chartW = width - spacing.lg * 4;
  // Peso objetivo recomendado (según composición corporal y objetivo) para dibujarlo como meta
  const gender = useSettingsStore((st) => st.gender);
  const heightCm = useSettingsStore((st) => st.heightCm);
  const weightKg = useSettingsStore((st) => st.weightKg);
  const goalKind = useSettingsStore((st) => st.goal);
  const bfManual = useSettingsStore((st) => st.bodyFatManualPct);
  const bfScale = useSettingsStore((st) => st.bodyFatScalePct);
  const weightGoal = useMemo(() => {
    if (!gender || !heightCm || !weightKg || !goalKind) return undefined;
    const r = recommendWeight({ sex: gender, heightCm, weightKg, bodyFatPct: bfManual ?? bfScale ?? null, goal: goalKind });
    return r.deltaKg !== 0 ? r.targetWeightKg : undefined;
  }, [gender, heightCm, weightKg, goalKind, bfManual, bfScale]);

  const v = useMemo(() => {
    if (!bundle) return null;
    const { input, today, sets, streak } = bundle;
    const days = range === "week" ? 7 : 30;
    const curStart = addDays(today, -(days - 1));
    const prevEnd = addDays(curStart, -1);
    const prevStart = addDays(prevEnd, -(days - 1));
    const cur = periodStats(input, curStart, today);
    const prev = periodStats(input, prevStart, prevEnd);
    const muscles = muscleVolume(sets, curStart, today);
    const keys = lastNDays(today, days);
    const label = (k: string) => (range === "week" ? dayLetter(k) : shortDate(k));

    const volumeBars = range === "week"
      ? dailyVolume(sets, keys).map((val, i) => ({ label: dayLetter(keys[i]), value: val, highlight: keys[i] === today }))
      : weeklyBuckets(sets, 8, today).map((w) => ({ label: shortDate(w.start), value: w.volume }));
    const stepBars = keys.map((k) => ({ label: label(k), value: input.steps[k] ?? 0 }));
    const sleepBars = keys.map((k) => ({ label: label(k), value: input.sleepH[k] ? Math.round(input.sleepH[k] * 10) / 10 : 0 }));

    const wDays = range === "week" ? 30 : 90;
    const wFrom = addDays(today, -wDays);
    const wPts = input.weight.filter((p) => p.day >= wFrom).map((p) => ({ t: parseLocalISO(p.day).getTime() / 86400000, v: p.kg, day: p.day }));

    const musRows = (Object.keys(muscles) as MuscleId[]).map((m) => ({ label: MUSCLE_LABEL[m], value: muscles[m]! })).sort((a, b) => b.value - a.value).slice(0, 8);
    const lines = buildSummary(cur, prev, muscles, streak, range === "week" ? "semana" : "mes");

    // "hace 30 días vs hoy": siempre ventanas de 30 días
    const c30 = periodStats(input, addDays(today, -29), today);
    const p30 = periodStats(input, addDays(today, -59), addDays(today, -30));
    const wThen = weightNear(input.weight, addDays(today, -30)), wNow = weightNear(input.weight, today, 5);
    return { cur, prev, lines, volumeBars, stepBars, sleepBars, wPts, musRows, c30, p30, wThen, wNow };
  }, [bundle, range]);

  if (!bundle || !v) {
    return <View style={styles.screen}><Text style={styles.loading}>Cargando tu progreso…</Text></View>;
  }

  const stepAvgGoal = 10000;
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={colors.accent} />}
    >
      <View style={styles.rangeRow}>
        <Chip label="Semana" active={range === "week"} onPress={() => setRange("week")} />
        <Chip label="Mes" active={range === "month"} onPress={() => setRange("month")} />
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => navigation.navigate("Achievements")} style={styles.trophyBtn} hitSlop={8}>
          <Icon name="trophy-outline" size={16} color={colors.accent} />
          <Text style={styles.trophyText}>Logros</Text>
        </Pressable>
      </View>
      {!bundle.healthLoaded && <Text style={styles.syncing}>Leyendo pasos, sueño y peso de Health Connect…</Text>}

      <GhostCard snapshot={bundle.snapshot} today={bundle.today} />

      {/* Resumen en texto */}
      <SectionHeader title={range === "week" ? "Resumen de la semana" : "Resumen del mes"} />
      <Card>
        {v.lines.map((l, i) => (
          <View key={i} style={[styles.sumRow, i > 0 && styles.sumBorder]}>
            <Icon name={l.icon} size={18} color={l.tone === "good" ? colors.ok : l.tone === "bad" ? colors.warning : colors.textMuted} />
            <Text style={styles.sumText}>{l.text}</Text>
          </View>
        ))}
      </Card>

      {/* Tarjetas con variación */}
      <View style={styles.tiles}>
        <Tile label="Entrenos" value={`${v.cur.sessions}`} delta={<DeltaPill delta={v.prev.sessions ? v.cur.sessions - v.prev.sessions : null} suffix="" />} />
        <Tile label="Volumen" value={`${Math.round(v.cur.volume / 100) / 10}k kg`} delta={<DeltaPill delta={pctDelta(v.cur.volume, v.prev.volume)} />} />
        <Tile label="Pasos/día" value={v.cur.avgSteps ? v.cur.avgSteps.toLocaleString("es-PE") : "—"} delta={<DeltaPill delta={pctDelta(v.cur.avgSteps, v.prev.avgSteps)} />} />
        <Tile label="Sueño" value={v.cur.avgSleepH ? `${v.cur.avgSleepH.toFixed(1)} h` : "—"} delta={<DeltaPill delta={v.cur.avgSleepH !== null && v.prev.avgSleepH !== null ? v.cur.avgSleepH - v.prev.avgSleepH : null} suffix=" h" decimals={1} />} />
      </View>

      {/* Volumen */}
      <SectionHeader title={range === "week" ? "Volumen por día" : "Volumen por semana"} />
      <Card><BarChart data={v.volumeBars} /></Card>

      {/* Músculos */}
      <SectionHeader title="Volumen por músculo" />
      <Card><HBarList rows={v.musRows} /></Card>

      {/* Pasos */}
      <SectionHeader title="Pasos diarios" />
      <Card>
        <BarChart data={v.stepBars} goal={stepAvgGoal} goalLabel="10k" color={colors.concentric} />
      </Card>

      {/* Sueño */}
      <SectionHeader title="Sueño (horas dormidas)" />
      <Card>
        <BarChart data={v.sleepBars} goal={7} goalLabel="7 h" color={colors.bottom} />
        {v.cur.sleepDays > 0 && <Text style={styles.cardNote}>{v.cur.sleepDays} noches con datos · promedio {v.cur.avgSleepH!.toFixed(1)} h</Text>}
      </Card>

      {/* Peso */}
      <SectionHeader title="Peso" />
      <Card>
        <LineChart
          points={v.wPts}
          width={chartW}
          unit=" kg"
          goal={weightGoal}
          goalLabel={weightGoal ? `Meta ${weightGoal} kg` : undefined}
          startLabel={v.wPts.length ? shortDate(v.wPts[0].day) : undefined}
          endLabel={v.wPts.length ? shortDate(v.wPts[v.wPts.length - 1].day) : undefined}
        />
        {v.wPts.length >= 2 && (
          <Text style={styles.cardNote}>
            {v.wPts[v.wPts.length - 1].v.toFixed(1)} kg ahora · {(v.wPts[v.wPts.length - 1].v - v.wPts[0].v > 0 ? "+" : "")}{(v.wPts[v.wPts.length - 1].v - v.wPts[0].v).toFixed(1)} kg en el periodo
          </Text>
        )}
      </Card>

      {/* Hace 30 días vs hoy */}
      <SectionHeader title="Hace 30 días vs hoy" />
      <Card>
        <CmpHeader />
        <CmpRow label="Entrenos" a={`${v.p30.sessions}`} b={`${v.c30.sessions}`} d={v.p30.sessions ? v.c30.sessions - v.p30.sessions : null} suffix="" />
        <CmpRow label="Volumen (kg)" a={v.p30.volume.toLocaleString("es-PE")} b={v.c30.volume.toLocaleString("es-PE")} d={pctDelta(v.c30.volume, v.p30.volume)} />
        <CmpRow label="Pasos/día" a={v.p30.avgSteps ? v.p30.avgSteps.toLocaleString("es-PE") : "—"} b={v.c30.avgSteps ? v.c30.avgSteps.toLocaleString("es-PE") : "—"} d={pctDelta(v.c30.avgSteps, v.p30.avgSteps)} />
        <CmpRow label="Sueño (h)" a={v.p30.avgSleepH ? v.p30.avgSleepH.toFixed(1) : "—"} b={v.c30.avgSleepH ? v.c30.avgSleepH.toFixed(1) : "—"} d={v.p30.avgSleepH && v.c30.avgSleepH ? v.c30.avgSleepH - v.p30.avgSleepH : null} suffix=" h" decimals={1} />
        <CmpRow label="Proteína (g/día)" a={v.p30.avgProtein ? `${v.p30.avgProtein}` : "—"} b={v.c30.avgProtein ? `${v.c30.avgProtein}` : "—"} d={pctDelta(v.c30.avgProtein, v.p30.avgProtein)} />
        <CmpRow label="Peso (kg)" a={v.wThen ? v.wThen.toFixed(1) : "—"} b={v.wNow ? v.wNow.toFixed(1) : "—"} d={v.wThen && v.wNow ? v.wNow - v.wThen : null} suffix=" kg" decimals={1} goodWhenUp={false} neutral />
        <Text style={styles.cardNote}>Columna izquierda: los 30 días anteriores · derecha: los últimos 30 días.</Text>
      </Card>

      {/* Fotos */}
      <SectionHeader title="Fotos de progreso" />
      <Card><PhotoCompare /></Card>
    </ScrollView>
  );
};

// ---------------------------------------------------------------------------
const Tile: React.FC<{ label: string; value: string; delta: React.ReactNode }> = ({ label, value, delta }) => (
  <View style={styles.tile}>
    <Text style={styles.tileLabel}>{label}</Text>
    <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    {delta}
  </View>
);

const CmpHeader = () => (
  <View style={styles.cmpRow}>
    <Text style={[styles.cmpLabel, { color: colors.textDim }]} />
    <Text style={[styles.cmpVal, { color: colors.textDim }]}>Antes</Text>
    <Text style={[styles.cmpVal, { color: colors.textDim }]}>Hoy</Text>
    <Text style={[styles.cmpDelta]} />
  </View>
);

const CmpRow: React.FC<{ label: string; a: string; b: string; d: number | null; suffix?: string; decimals?: number; goodWhenUp?: boolean; neutral?: boolean }> = ({
  label, a, b, d, suffix = "%", decimals = 0, goodWhenUp = true, neutral
}) => (
  <View style={[styles.cmpRow, styles.sumBorder]}>
    <Text style={styles.cmpLabel}>{label}</Text>
    <Text style={styles.cmpVal}>{a}</Text>
    <Text style={[styles.cmpVal, { color: colors.bright, fontFamily: "Inter-ExtraBold" }]}>{b}</Text>
    <View style={styles.cmpDelta}>
      {neutral && d !== null
        ? <Text style={{ color: colors.textMuted, fontSize: 12, fontFamily: "Inter-ExtraBold" }}>{d > 0 ? "+" : ""}{d.toFixed(decimals)}{suffix}</Text>
        : <DeltaPill delta={d} goodWhenUp={goodWhenUp} suffix={suffix} decimals={decimals} />}
    </View>
  </View>
);

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: 60 },
  loading: { color: colors.textMuted, padding: spacing.xl, textAlign: "center" },
  rangeRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  trophyBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.accentDim, paddingHorizontal: spacing.md, paddingVertical: 7, borderRadius: radius.xl },
  trophyText: { color: colors.accent, fontFamily: "Inter-ExtraBold", fontSize: 12 },
  syncing: { color: colors.textDim, fontSize: 11, marginTop: spacing.sm },
  sumRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md, paddingVertical: spacing.sm },
  sumBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  sumText: { color: colors.text, flex: 1, fontSize: 14, lineHeight: 20 },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.md },
  tile: { width: "48.5%", backgroundColor: colors.bgCard, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.line },
  tileLabel: { color: colors.textMuted, fontSize: 12, fontFamily: "Inter-Bold" },
  tileValue: { ...type.metric, color: colors.bright, marginVertical: 2 },
  cardNote: { color: colors.textDim, fontSize: 11, marginTop: spacing.sm },
  cmpRow: { flexDirection: "row", alignItems: "center", paddingVertical: 8 },
  cmpLabel: { flex: 1.3, color: colors.text, fontSize: 13, fontFamily: "Inter-SemiBold" },
  cmpVal: { flex: 1, textAlign: "right", color: colors.textMuted, fontSize: 13 },
  cmpDelta: { flex: 1, alignItems: "flex-end" }
});
