/**
 * FreeExerciseScreen.tsx - Registro de ejercicios libres (v0.12).
 *
 * "Lo que tú indiques cuenta": cualquier ejercicio, deporte o actividad, aunque no esté
 * en el catálogo. Registro exprés (nombre + métrica + esfuerzo), entrada por frase/voz,
 * y "Mis ejercicios libres" para repetir lo habitual en 1-2 toques.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, TextInput, ScrollView, Pressable, StyleSheet, Alert } from "react-native";
import { useRoute } from "@react-navigation/native";
import { colors, spacing, radius } from "@/theme/colors";
import { Card, Chip, PrimaryButton, SectionHeader } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { invalidateStatsCache } from "@/modules/stats/statsRepo";
import { parseFreeText, type ParsedFree } from "./parseFreeText";
import { previewXp, FREE_RULES } from "./freeXp";
import {
  saveFreeActivity, validateFree, listRecent, listFrequent, suggestNames, deleteFreeActivity,
  nameKeyOf, type FreeTemplate
} from "./freeRepo";
import type { FreeAttribute, FreeEffort, FreeInput, FreeMetric, FreeRow } from "./types";

const METRICS: { id: FreeMetric; label: string }[] = [
  { id: "duration", label: "Tiempo" },
  { id: "strength", label: "Series" },
  { id: "distance", label: "Distancia" },
  { id: "rounds", label: "Rondas" }
];
const EFFORTS: { id: FreeEffort; label: string }[] = [
  { id: "suave", label: "Suave" }, { id: "moderado", label: "Moderado" }, { id: "intenso", label: "Intenso" }
];
const ATTRS: { id: FreeAttribute; label: string }[] = [
  { id: "fuerza", label: "Fuerza" }, { id: "resistencia", label: "Resistencia" }, { id: "movilidad", label: "Movilidad" }
];

const toNum = (s: string): number | null => {
  const n = parseFloat(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const str = (n: number | null | undefined): string => (n === null || n === undefined ? "" : String(n));

function inferAttribute(metric: FreeMetric, name: string): FreeAttribute {
  if (metric === "strength") return "fuerza";
  return /yoga|estir|movilidad|stretch|pilates|flexibilidad/.test(nameKeyOf(name)) ? "movilidad" : "resistencia";
}

function describe(r: FreeRow): string {
  const parts: string[] = [];
  if (r.metric === "strength") {
    parts.push(`${r.sets_count}×${r.reps}`);
    if (r.weight_kg) parts.push(`${r.weight_kg} kg`);
  } else if (r.metric === "duration") parts.push(`${r.minutes} min`);
  else if (r.metric === "distance") { parts.push(`${r.distance_km} km`); if (r.minutes) parts.push(`${r.minutes} min`); }
  else { parts.push(`${r.rounds} rondas`); if (r.minutes) parts.push(`${r.minutes} min`); }
  parts.push(r.effort);
  return parts.join(" · ");
}

const dayLabel = (ms: number): string => {
  const d = new Date(ms);
  return `${d.getDate()}/${d.getMonth() + 1}`;
};

export const FreeExerciseScreen: React.FC = () => {
  const [quick, setQuick] = useState("");
  const [name, setName] = useState("");
  const [metric, setMetric] = useState<FreeMetric>("duration");
  const [minutes, setMinutes] = useState("");
  const [distance, setDistance] = useState("");
  const [rounds, setRounds] = useState("");
  const [sets, setSets] = useState("");
  const [reps, setReps] = useState("");
  const [weight, setWeight] = useState("");
  const [effort, setEffort] = useState<FreeEffort>("moderado");
  const [attribute, setAttribute] = useState<FreeAttribute | null>(null);

  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [templates, setTemplates] = useState<FreeTemplate[]>([]);
  const [recent, setRecent] = useState<FreeRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err" | "info"; text: string } | null>(null);
  const [showFormula, setShowFormula] = useState(false);

  // Una misión rápida (Inicio) abre esta pantalla con los datos ya rellenos: basta tocar Guardar.
  const route = useRoute<any>();
  const prefill = route.params?.prefill;
  useEffect(() => {
    if (!prefill) return;
    setName(prefill.name ?? ""); setMetric(prefill.metric ?? "duration");
    setMinutes(str(prefill.minutes)); setSets(str(prefill.sets)); setReps(str(prefill.reps)); setWeight(str(prefill.weightKg));
    setDistance(""); setRounds("");
    setEffort(prefill.effort ?? "moderado"); setAttribute(prefill.attribute ?? null);
    setMessage({ kind: "info", text: `Cargué "${prefill.name}". Ajusta lo que quieras y toca Guardar.` });
  }, [prefill]);

  const reload = useCallback(async () => {
    try {
      const [t, r] = await Promise.all([listFrequent(12), listRecent(10)]);
      setTemplates(t);
      setRecent(r);
    } catch (e) {
      console.warn("[FreeExercise] no se pudo cargar el historial:", e);
    }
  }, []);
  useEffect(() => { reload(); }, [reload]);

  // Autocompletado con tu historial personal
  useEffect(() => {
    const t = setTimeout(() => {
      suggestNames(name).then(setSuggestions).catch(() => setSuggestions([]));
    }, 150);
    return () => clearTimeout(t);
  }, [name]);

  const input: FreeInput = useMemo(() => ({
    name, metric, effort,
    minutes: toNum(minutes), distanceKm: toNum(distance), rounds: toNum(rounds),
    sets: toNum(sets), reps: toNum(reps), weightKg: toNum(weight),
    attribute: attribute ?? inferAttribute(metric, name)
  }), [name, metric, effort, minutes, distance, rounds, sets, reps, weight, attribute]);

  const preview = useMemo(() => {
    if (validateFree({ ...input, name: input.name || "x" })) return null;
    return previewXp(input);
  }, [input]);

  const applyParsed = (p: ParsedFree) => {
    if (p.name) setName(p.name);
    if (p.metric) setMetric(p.metric);
    if (p.minutes !== null) setMinutes(str(p.minutes));
    if (p.distanceKm !== null) setDistance(str(p.distanceKm));
    if (p.rounds !== null) setRounds(str(p.rounds));
    if (p.sets !== null) setSets(str(p.sets));
    if (p.reps !== null) setReps(str(p.reps));
    if (p.weightKg !== null) setWeight(str(p.weightKg));
    if (p.effort) setEffort(p.effort);
    if (p.attribute) setAttribute(p.attribute);
  };

  const understand = () => {
    if (!quick.trim()) { setMessage({ kind: "info", text: "Escribe o dicta una frase, por ejemplo: 30 min de bici estacionaria." }); return; }
    const p = parseFreeText(quick);
    if (p.found === 0) {
      setName(p.name || quick.trim());
      setMessage({ kind: "info", text: "No encontré cifras. Pon el nombre y completa los datos de abajo." });
      return;
    }
    applyParsed(p);
    setMessage({ kind: "info", text: "Listo, revisa los datos y toca Guardar." });
  };

  const applyTemplate = (t: FreeTemplate) => {
    setName(t.name); setMetric(t.metric);
    setMinutes(str(t.minutes)); setDistance(str(t.distanceKm)); setRounds(str(t.rounds));
    setSets(str(t.sets)); setReps(str(t.reps)); setWeight(str(t.weightKg));
    setEffort(t.effort); setAttribute(t.attribute);
    setMessage({ kind: "info", text: `Cargué "${t.name}" con tus valores de la última vez.` });
  };

  const clearForm = () => {
    setQuick(""); setName(""); setMinutes(""); setDistance(""); setRounds(""); setSets(""); setReps(""); setWeight("");
    setAttribute(null);
  };

  const save = async () => {
    const err = validateFree(input);
    if (err) { setMessage({ kind: "err", text: err }); return; }
    setSaving(true);
    try {
      const res = await saveFreeActivity(input);
      invalidateStatsCache();
      const xp = res.xp > 0 ? `+${res.xp} XP` : "registrado";
      setMessage({ kind: "ok", text: res.isPR ? `¡Nuevo récord! ${xp}` : `¡Listo! ${xp}` });
      clearForm();
      await reload();
    } catch (e: any) {
      setMessage({ kind: "err", text: e?.message ?? "No se pudo guardar. Intenta de nuevo." });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (r: FreeRow) => {
    Alert.alert("Borrar registro", `¿Borrar "${r.name}"? Se quitará de tu XP y estadísticas.`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Borrar", style: "destructive",
        onPress: async () => {
          try { await deleteFreeActivity(r.id); invalidateStatsCache(); await reload(); }
          catch (e) { setMessage({ kind: "err", text: "No se pudo borrar." }); }
        }
      }
    ]);
  };

  const field = (label: string, value: string, set: (s: string) => void, ph: string, flex = 1) => (
    <View style={{ flex }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value} onChangeText={(t) => set(t.replace(/[^0-9.,]/g, ""))} placeholder={ph}
        placeholderTextColor={colors.textDim} keyboardType="decimal-pad" maxLength={7}
        selectTextOnFocus style={styles.input}
      />
    </View>
  );

  return (
    <ScrollView
      style={styles.scroll} contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>Ejercicio libre</Text>
      <Text style={styles.subtitle}>Cualquier ejercicio, deporte o actividad. Lo que tú indiques cuenta.</Text>

      {/* Frase / voz */}
      <Card style={{ marginTop: spacing.lg }}>
        <Text style={styles.cardTitle}>Escribe o dicta</Text>
        <TextInput
          value={quick} onChangeText={setQuick} onSubmitEditing={understand} returnKeyType="done"
          placeholder="Ej: 4 series de 12 reps con 30 kg en press libre"
          placeholderTextColor={colors.textDim} style={[styles.input, { textAlign: "left" }]}
        />
        <View style={styles.rowBetween}>
          <Text style={styles.hint}>Tip: toca el micrófono de tu teclado para dictar.</Text>
          <PrimaryButton label="Entender" icon="sparkles" variant="ghost" onPress={understand} style={{ paddingVertical: 8 }} />
        </View>
      </Card>

      {/* Mis ejercicios libres */}
      {templates.length > 0 && (
        <>
          <SectionHeader title="Mis ejercicios libres" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.chipRow}>
              {templates.map((t) => (
                <Chip key={t.key} label={t.name} icon="flash" onPress={() => applyTemplate(t)} />
              ))}
            </View>
          </ScrollView>
        </>
      )}

      {/* Formulario exprés */}
      <Card style={{ marginTop: spacing.lg }}>
        <Text style={styles.fieldLabel}>¿Qué hiciste?</Text>
        <TextInput
          value={name} onChangeText={setName} placeholder="Nombre del ejercicio o actividad"
          placeholderTextColor={colors.textDim} maxLength={60} style={[styles.input, { textAlign: "left" }]}
        />
        {suggestions.length > 0 && (
          <View style={styles.chipRow}>
            {suggestions.map((s) => <Chip key={s} label={s} onPress={() => setName(s)} />)}
          </View>
        )}

        <Text style={[styles.fieldLabel, { marginTop: spacing.md }]}>Cómo lo mides</Text>
        <View style={styles.chipRow}>
          {METRICS.map((m) => <Chip key={m.id} label={m.label} active={metric === m.id} onPress={() => setMetric(m.id)} />)}
        </View>

        <View style={[styles.row, { marginTop: spacing.md }]}>
          {metric === "duration" && field("Minutos", minutes, setMinutes, "30")}
          {metric === "strength" && (
            <>
              {field("Series", sets, setSets, "4")}
              {field("Reps", reps, setReps, "12")}
              {field("Peso (kg)", weight, setWeight, "0")}
            </>
          )}
          {metric === "distance" && (
            <>
              {field("Kilómetros", distance, setDistance, "5")}
              {field("Minutos (opcional)", minutes, setMinutes, "28")}
            </>
          )}
          {metric === "rounds" && (
            <>
              {field("Rondas", rounds, setRounds, "5")}
              {field("Minutos (opcional)", minutes, setMinutes, "15")}
            </>
          )}
        </View>

        <Text style={[styles.fieldLabel, { marginTop: spacing.md }]}>Esfuerzo</Text>
        <View style={styles.chipRow}>
          {EFFORTS.map((e) => <Chip key={e.id} label={e.label} active={effort === e.id} onPress={() => setEffort(e.id)} />)}
        </View>

        <Text style={[styles.fieldLabel, { marginTop: spacing.md }]}>Tipo (opcional)</Text>
        <View style={styles.chipRow}>
          {ATTRS.map((a) => (
            <Chip key={a.id} label={a.label} active={attribute === a.id} onPress={() => setAttribute(attribute === a.id ? null : a.id)} />
          ))}
        </View>

        <Pressable onPress={() => setShowFormula((v) => !v)} style={styles.xpRow}>
          <Icon name="information-circle-outline" size={18} color={colors.accent} />
          <Text style={styles.xpText}>
            {preview ? `≈ +${preview.xp} XP al guardar` : "Completa los datos para ver tu XP"}
          </Text>
          <Text style={styles.link}>{showFormula ? "Ocultar" : "¿Cómo se calcula?"}</Text>
        </Pressable>
        {showFormula && (
          <Text style={styles.hint}>
            {preview ? `${preview.detail}. ` : ""}
            Además ganas 50 XP si es tu primer entreno del día. Las actividades de tiempo, distancia o rondas
            suman hasta {FREE_RULES.dailyXpCap} XP por día y cuentan como día entrenado desde {FREE_RULES.dayThresholdMin} minutos.
            Las series con peso puntúan como cualquier otra serie.
          </Text>
        )}

        {message && (
          <Text style={[styles.msg, message.kind === "ok" && { color: colors.ok }, message.kind === "err" && { color: colors.error }]}>
            {message.text}
          </Text>
        )}

        <PrimaryButton
          label={saving ? "Guardando…" : "Guardar"} icon="checkmark-circle"
          onPress={() => { if (!saving) save(); }} style={{ marginTop: spacing.md }}
        />
      </Card>

      {/* Recientes */}
      {recent.length > 0 && (
        <>
          <SectionHeader title="Recientes" />
          {recent.map((r) => (
            <Card key={r.id} style={styles.recentCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.recentName} numberOfLines={1}>{r.name}</Text>
                <Text style={styles.hint}>{dayLabel(r.performed_at)} · {describe(r)}{r.xp > 0 ? ` · +${r.xp} XP` : ""}</Text>
              </View>
              <Pressable onPress={() => confirmDelete(r)} hitSlop={12}>
                <Icon name="trash-outline" size={20} color={colors.textMuted} />
              </Pressable>
            </Card>
          ))}
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  title: { fontFamily: "sans-serif-condensed", fontWeight: "700", fontSize: 34, letterSpacing: 0.4, textTransform: "uppercase", color: colors.bright },
  subtitle: { color: colors.textMuted, fontSize: 14, marginTop: 4 },
  cardTitle: { color: colors.bright, fontSize: 16, fontWeight: "700", marginBottom: 8 },
  fieldLabel: { color: colors.textMuted, fontSize: 12, fontWeight: "600", marginBottom: 6 },
  input: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md,
    paddingHorizontal: 12, paddingVertical: 10, color: colors.text, fontSize: 16, textAlign: "center"
  },
  row: { flexDirection: "row", gap: 10 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10, gap: 10 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  hint: { color: colors.textDim, fontSize: 12, lineHeight: 17, flexShrink: 1 },
  xpRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: spacing.md },
  xpText: { color: colors.text, fontSize: 14, fontWeight: "600", flex: 1 },
  link: { color: colors.accent, fontSize: 12, fontWeight: "600" },
  msg: { color: colors.textMuted, fontSize: 14, marginTop: spacing.md, fontWeight: "600" },
  recentCard: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 8 },
  recentName: { color: colors.bright, fontSize: 15, fontWeight: "700" }
});

export default FreeExerciseScreen;
