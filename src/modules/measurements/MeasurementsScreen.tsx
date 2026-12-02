/**
 * MeasurementsScreen.tsx - Medidas corporales + recomendaciones.
 * Escribes tus medidas (tocando cada número), ves tu % de grasa estimado,
 * índices de salud y un peso objetivo calculado con tu composición.
 */
import React, { useEffect, useMemo, useState, useCallback } from "react";
import { View, Text, ScrollView, StyleSheet, Pressable, Alert, KeyboardAvoidingView, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, spacing, radius } from "@/theme/colors";
import { Card, SectionHeader, PrimaryButton, NumberField, FadeIn, BottomSheet, EmptyState } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { useSettingsStore } from "@/store/settingsStore";
import {
  summarize, recommendWeight, diffMeasures,
  type MeasureKey, type Measures
} from "./bodyCalc";
import { saveMeasurements, loadLatestMeasures, loadMeasureHistory, type MeasureRow } from "./measurementsRepo";

const FIELDS: { key: MeasureKey; label: string; hint: string; unit: string; min: number; max: number; decimals: number }[] = [
  { key: "weight_kg", label: "Peso", hint: "En ayunas, sin ropa", unit: "kg", min: 30, max: 300, decimals: 1 },
  { key: "neck_cm", label: "Cuello", hint: "Justo bajo la nuez", unit: "cm", min: 20, max: 70, decimals: 1 },
  { key: "waist_cm", label: "Cintura", hint: "A la altura del ombligo", unit: "cm", min: 40, max: 200, decimals: 1 },
  { key: "hip_cm", label: "Cadera", hint: "Parte más ancha", unit: "cm", min: 50, max: 200, decimals: 1 },
  { key: "chest_cm", label: "Pecho", hint: "A la altura de los pezones", unit: "cm", min: 60, max: 200, decimals: 1 },
  { key: "shoulders_cm", label: "Hombros", hint: "Contorno sobre los deltoides", unit: "cm", min: 70, max: 200, decimals: 1 },
  { key: "arm_cm", label: "Brazo", hint: "Bíceps relajado", unit: "cm", min: 15, max: 70, decimals: 1 },
  { key: "forearm_cm", label: "Antebrazo", hint: "Parte más gruesa", unit: "cm", min: 15, max: 60, decimals: 1 },
  { key: "thigh_cm", label: "Muslo", hint: "Parte alta, bajo el glúteo", unit: "cm", min: 30, max: 110, decimals: 1 },
  { key: "calf_cm", label: "Pantorrilla", hint: "Parte más gruesa", unit: "cm", min: 20, max: 70, decimals: 1 }
];

const LABEL: Record<MeasureKey, string> = Object.fromEntries(FIELDS.map((f) => [f.key, f.label])) as any;

export const MeasurementsScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const store = useSettingsStore();
  const [vals, setVals] = useState<Measures>({});
  const [history, setHistory] = useState<MeasureRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [showTips, setShowTips] = useState(false);

  const reload = useCallback(async () => {
    try {
      const [latest, hist] = await Promise.all([loadLatestMeasures(), loadMeasureHistory(8)]);
      setVals((v) => ({ ...latest, weight_kg: latest.weight_kg ?? store.weightKg ?? undefined, ...v }));
      setHistory(hist);
    } catch (e) { console.warn("[measurements] carga falló", e); }
  }, [store.weightKg]);

  useEffect(() => { void reload(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: MeasureKey) => (n: number) => setVals((v) => ({ ...v, [k]: n }));

  const summary = useMemo(
    () => summarize(store.gender, store.heightCm, vals, store.bodyFatManualPct ?? store.bodyFatScalePct ?? null),
    [store.gender, store.heightCm, vals, store.bodyFatManualPct, store.bodyFatScalePct]
  );
  const navyAvailable = useMemo(
    () => summarize(store.gender, store.heightCm, { ...vals }, null).bodyFatPct,
    [store.gender, store.heightCm, vals]
  );

  const weight = vals.weight_kg ?? store.weightKg ?? null;
  const rec = useMemo(() => {
    if (!store.gender || !store.heightCm || !weight || !store.goal) return null;
    return recommendWeight({
      sex: store.gender, heightCm: store.heightCm, weightKg: weight,
      bodyFatPct: summary.bodyFatPct, goal: store.goal
    });
  }, [store.gender, store.heightCm, weight, store.goal, summary.bodyFatPct]);

  const onSave = async () => {
    setSaving(true);
    try {
      const id = await saveMeasurements(vals, { bodyFatPct: navyAvailable });
      if (!id) { Alert.alert("Nada que guardar", "Escribe al menos una medida."); return; }
      if (vals.weight_kg) store.setOnboardingData({ weightKg: vals.weight_kg });
      await reload();
      Alert.alert("Guardado ✓", "Tus medidas quedaron registradas.");
    } catch (e: any) {
      Alert.alert("No se pudo guardar", String(e?.message ?? e));
    } finally { setSaving(false); }
  };

  const useBodyFat = () => {
    if (navyAvailable === null) return;
    store.setOnboardingData({ bodyFatManualPct: navyAvailable });
    Alert.alert("Plan actualizado", `Usaremos ~${navyAvailable}% de grasa para calcular tus calorías y proteína.`);
  };

  const needsHip = store.gender === "female";

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: insets.bottom + 40 }}
        keyboardShouldPersistTaps="handled"
      >
        <FadeIn>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={s.title}>Medidas corporales</Text>
            <Pressable onPress={() => setShowTips(true)} hitSlop={10} style={s.helpBtn}>
              <Icon name="help-circle-outline" size={22} color={colors.accent} />
            </Pressable>
          </View>
          <Text style={s.sub}>
            Toca un número para escribirlo. Con cintura y cuello{needsHip ? " (y cadera)" : ""} calculamos tu % de grasa
            y ajustamos tus recomendaciones.
          </Text>
        </FadeIn>

        {(!store.gender || !store.heightCm) && (
          <Card style={{ marginTop: spacing.md }}>
            <Text style={s.warn}>Falta tu género y altura (Más → Mi perfil) para calcular el % de grasa y las recomendaciones.</Text>
          </Card>
        )}

        <SectionHeader title="Tus medidas" />
        <View style={s.grid}>
          {FIELDS.map((f) => (
            <View key={f.key} style={[s.cell, f.key === "hip_cm" && !needsHip && { opacity: 0.85 }]}>
              <Text style={s.label}>{f.label}</Text>
              <View style={s.inputRow}>
                <NumberField
                  value={vals[f.key] ?? null}
                  onChange={set(f.key)}
                  min={f.min} max={f.max} decimals={f.decimals}
                  placeholder="—"
                  style={s.input}
                />
                <Text style={s.unit}>{f.unit}</Text>
              </View>
              <Text style={s.hint} numberOfLines={2}>{f.hint}</Text>
            </View>
          ))}
        </View>

        <SectionHeader title="Tu composición" />
        <Card elevated>
          <View style={s.metrics}>
            <Metric label="IMC" value={summary.bmi !== null ? String(summary.bmi) : "—"} sub={summary.bmiLabel} />
            <Metric label="% grasa (est.)" value={summary.bodyFatPct !== null ? `${summary.bodyFatPct}%` : "—"} sub={summary.bodyFatLabel} />
            <Metric label="Masa magra" value={summary.leanMassKg !== null ? `${summary.leanMassKg} kg` : "—"} />
            <Metric label="Masa grasa" value={summary.fatMassKg !== null ? `${summary.fatMassKg} kg` : "—"} />
            <Metric label="Cintura/altura" value={summary.whtr ? String(summary.whtr.value) : "—"} sub={summary.whtr?.label ?? null} />
            <Metric label="Cintura/cadera" value={summary.whr ? String(summary.whr.value) : "—"} sub={summary.whr?.label ?? null} />
          </View>
          {navyAvailable === null && (
            <Text style={s.note}>
              Para estimar tu % de grasa escribe cintura y cuello{needsHip ? " y cadera" : ""}. Es una estimación (método Navy,
              ±3–4 puntos): úsala para ver tu tendencia, no como cifra exacta.
            </Text>
          )}
        </Card>

        {rec && (
          <>
            <SectionHeader title="Recomendación de peso" />
            <Card elevated>
              <Text style={s.recBig}>{rec.targetWeightKg} kg</Text>
              <Text style={s.recSub}>
                {rec.deltaKg === 0
                  ? "Mantén tu peso actual"
                  : `${rec.deltaKg < 0 ? "Bajar" : "Subir"} ${Math.abs(rec.deltaKg)} kg${rec.weeks ? ` · ~${rec.weeks} semanas` : ""}`}
                {rec.targetBodyFatPct !== null ? ` · grasa objetivo ~${rec.targetBodyFatPct}%` : ""}
              </Text>
              {rec.bmiRange && (
                <Text style={s.note}>Rango de IMC saludable para tu altura: {rec.bmiRange.min}–{rec.bmiRange.max} kg.</Text>
              )}
              {rec.notes.map((n, i) => <Text key={i} style={s.note}>• {n}</Text>)}
              <Text style={s.disclaimer}>Orientativo: no sustituye la opinión de un médico o nutricionista.</Text>
            </Card>
          </>
        )}

        <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
          <PrimaryButton label={saving ? "Guardando…" : "Guardar medidas"} icon="save-outline" onPress={onSave} />
          {navyAvailable !== null && (
            <PrimaryButton label={`Usar ${navyAvailable}% de grasa en mi plan`} variant="ghost" onPress={useBodyFat} />
          )}
        </View>

        {history.length === 0 && (
          <EmptyState
            icon="resize-outline"
            title="Aún no guardas medidas"
            subtitle="Escribe cintura y cuello (y cadera si eres mujer), toca «Guardar medidas» y aquí verás cómo cambian semana a semana."
            style={{ marginTop: spacing.lg }}
          />
        )}

        {history.length > 0 && (
          <>
            <SectionHeader title="Historial" />
            {history.map((h, i) => {
              const prev = history[i + 1];
              const d = prev ? diffMeasures(prev, h) : {};
              const shown = (Object.keys(LABEL) as MeasureKey[]).filter((k) => typeof h[k] === "number").slice(0, 4);
              return (
                <Card key={h.id} style={{ marginBottom: spacing.sm }}>
                  <Text style={s.histDate}>{new Date(h.measured_at).toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric" })}</Text>
                  <View style={s.histRow}>
                    {shown.map((k) => (
                      <Text key={k} style={s.histItem}>
                        {LABEL[k]} {h[k]}
                        {typeof d[k] === "number" && d[k] !== 0 ? (
                          <Text style={{ color: d[k]! < 0 ? colors.ok : colors.accent }}> ({d[k]! > 0 ? "+" : ""}{d[k]})</Text>
                        ) : null}
                      </Text>
                    ))}
                  </View>
                </Card>
              );
            })}
          </>
        )}
      </ScrollView>

      <BottomSheet visible={showTips} onClose={() => setShowTips(false)} title="Cómo medirte bien">
        {[
          ["Cuándo", "Siempre a la misma hora, mejor en ayunas y por la mañana."],
          ["Cinta", "Pegada a la piel, sin apretar y paralela al suelo."],
          ["Cintura", "A la altura del ombligo, tras soltar el aire (sin meter barriga)."],
          ["Cuello", "Justo debajo de la nuez, cinta horizontal."],
          ["Cadera", "En la parte más ancha de los glúteos."],
          ["Brazo / muslo", "Brazo relajado a medio bíceps; muslo en la parte alta."]
        ].map(([k, v]) => (
          <View key={k} style={{ flexDirection: "row", gap: spacing.sm, marginBottom: spacing.sm }}>
            <Text style={{ color: colors.accent, fontFamily: "Inter-ExtraBold", width: 92 }}>{k}</Text>
            <Text style={{ color: colors.text, flex: 1, lineHeight: 19 }}>{v}</Text>
          </View>
        ))}
        <PrimaryButton label="Entendido" onPress={() => setShowTips(false)} style={{ marginTop: spacing.md }} />
      </BottomSheet>
    </KeyboardAvoidingView>
  );
};

const Metric: React.FC<{ label: string; value: string; sub?: string | null }> = ({ label, value, sub }) => (
  <View style={s.metric}>
    <Text style={s.metricLabel}>{label}</Text>
    <Text style={s.metricValue}>{value}</Text>
    {sub ? <Text style={s.metricSub} numberOfLines={1}>{sub}</Text> : null}
  </View>
);

const s = StyleSheet.create({
  title: { color: colors.bright, fontSize: 30, fontFamily: "Inter-ExtraBold", letterSpacing: -0.5 },
  helpBtn: { padding: 4 },
  sub: { color: colors.textMuted, fontSize: 14, marginTop: 6, lineHeight: 20 },
  warn: { color: colors.accent, fontSize: 13, lineHeight: 18 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  cell: {
    width: "48.5%", backgroundColor: colors.bgCard, borderRadius: radius.lg, padding: spacing.md,
    borderWidth: 1, borderColor: colors.line
  },
  label: { color: colors.text, fontSize: 13, fontFamily: "Inter-Bold" },
  inputRow: { flexDirection: "row", alignItems: "flex-end", gap: 6, marginTop: 6 },
  input: {
    flex: 1, color: colors.bright, fontSize: 26, fontFamily: "Inter-ExtraBold", textAlign: "left",
    borderBottomWidth: 2, borderBottomColor: colors.accent, paddingBottom: 2
  },
  unit: { color: colors.textMuted, fontSize: 12, fontFamily: "Inter-SemiBold", paddingBottom: 6 },
  hint: { color: colors.textDim, fontSize: 11, marginTop: 6 },
  metrics: { flexDirection: "row", flexWrap: "wrap", rowGap: spacing.md },
  metric: { width: "50%" },
  metricLabel: { color: colors.textMuted, fontSize: 11, fontFamily: "Inter-Bold", letterSpacing: 0.4 },
  metricValue: { color: colors.bright, fontSize: 22, fontFamily: "Inter-ExtraBold", marginTop: 2 },
  metricSub: { color: colors.accent, fontSize: 11, fontFamily: "Inter-SemiBold" },
  note: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: spacing.sm },
  disclaimer: { color: colors.textDim, fontSize: 11, marginTop: spacing.md, fontStyle: "italic" },
  recBig: { color: colors.bright, fontSize: 38, fontFamily: "Inter-ExtraBold", letterSpacing: -1 },
  recSub: { color: colors.accent, fontSize: 14, fontFamily: "Inter-Bold", marginTop: 2 },
  histDate: { color: colors.textMuted, fontSize: 12, fontFamily: "Inter-Bold" },
  histRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, marginTop: 6 },
  histItem: { color: colors.text, fontSize: 13 }
});
