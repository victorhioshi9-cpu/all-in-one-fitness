/**
 * WorkoutCompleteModal.tsx - Pantalla de celebración al terminar el entreno.
 * Volumen que sube contando, récords, comparación con el entreno anterior y
 * botón para compartir. Confeti al abrirse (más si hay récords).
 */
import React from "react";
import { Modal, View, Text, ScrollView, StyleSheet, Share, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, spacing, radius, glow } from "@/theme/colors";
import { Icon } from "@/components/Icon";
import { AnimatedNumber, PrimaryButton, ExerciseThumb, GradientBox, FadeIn } from "@/components/ui";
import { Confetti } from "@/components/Confetti";
import type { CoverKey } from "@/theme/images";
import type { WorkoutSummaryData } from "./workoutSummary";

const fmtDuration = (sec: number) => {
  const m = Math.round(sec / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.max(1, m)} min`;
};

export function buildShareText(s: WorkoutSummaryData): string {
  const lines = [
    `Entreno completado: ${s.totalVolumeKg.toLocaleString("es-PE")} kg de volumen`,
    `${s.totalSets} series · ${s.totalReps} reps · ${fmtDuration(s.durationSec)}`
  ];
  if (s.prs.length) lines.push(`Récords: ${s.prs.map((p) => `${p.name} ≈ ${p.value} kg`).join(", ")}`);
  lines.push("— All-in-One Fitness");
  return lines.join("\n");
}

export const WorkoutCompleteModal: React.FC<{
  visible: boolean;
  summary: WorkoutSummaryData | null;
  onClose: () => void;
}> = ({ visible, summary, onClose }) => {
  const insets = useSafeAreaInsets();
  if (!summary) return null;
  const delta = summary.previous && summary.previous.volumeKg > 0
    ? Math.round(((summary.totalVolumeKg - summary.previous.volumeKg) / summary.previous.volumeKg) * 100)
    : null;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={s.root}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + 120 }}>
          <FadeIn style={{ alignItems: "center" }}>
            <GradientBox colors={colors.gradientPrimary} radius={36} style={[s.badge, glow(colors.accent)]}>
              <Icon name="trophy" size={34} color="#08080c" />
            </GradientBox>
            <Text style={s.title}>¡Entreno completado!</Text>
            <Text style={s.sub}>{summary.name}</Text>
          </FadeIn>

          <FadeIn delay={150} style={{ alignItems: "center", marginTop: spacing.xl }}>
            <AnimatedNumber value={summary.totalVolumeKg} style={s.bigNumber} duration={1200} />
            <Text style={s.bigLabel}>kg de volumen total</Text>
            {delta !== null && (
              <View style={[s.deltaPill, { backgroundColor: (delta >= 0 ? colors.ok : colors.error) + "22" }]}>
                <Icon name={delta >= 0 ? "trending-up" : "trending-down"} size={14} color={delta >= 0 ? colors.ok : colors.error} />
                <Text style={[s.deltaText, { color: delta >= 0 ? colors.ok : colors.error }]}>
                  {delta >= 0 ? "+" : ""}{delta}% vs tu entreno anterior
                </Text>
              </View>
            )}
          </FadeIn>

          <FadeIn delay={300} style={s.statsRow}>
            <Stat icon="time-outline" value={fmtDuration(summary.durationSec)} label="Duración" />
            <Stat icon="layers-outline" value={String(summary.totalSets)} label="Series" />
            <Stat icon="repeat-outline" value={String(summary.totalReps)} label="Repeticiones" />
          </FadeIn>

          {summary.prs.length > 0 && (
            <FadeIn delay={450}>
              <Text style={s.section}>Nuevos récords</Text>
              {summary.prs.map((p) => (
                <View key={p.exerciseId} style={s.prCard}>
                  <Icon name="trophy" size={20} color={colors.prGold} />
                  <Text style={s.prName} numberOfLines={1}>{p.name}</Text>
                  <Text style={s.prValue}>1RM ≈ {p.value} kg</Text>
                </View>
              ))}
            </FadeIn>
          )}

          <FadeIn delay={600}>
            <Text style={s.section}>Lo que hiciste</Text>
            {summary.exercises.map((e) => (
              <View key={e.exerciseId} style={s.exRow}>
                <ExerciseThumb exerciseId={e.exerciseId} category={(e.category as CoverKey) ?? "free_weight"} size={46} />
                <View style={{ flex: 1 }}>
                  <Text style={s.exName} numberOfLines={1}>{e.name}</Text>
                  <Text style={s.exMeta}>
                    {e.sets} {e.sets === 1 ? "serie" : "series"} · {e.reps} reps{e.bestWeightKg > 0 ? ` · hasta ${e.bestWeightKg} kg` : ""}
                  </Text>
                </View>
                <Text style={s.exVol}>{e.volumeKg.toLocaleString("es-PE")} kg</Text>
              </View>
            ))}
          </FadeIn>
        </ScrollView>

        <View style={[s.footer, { paddingBottom: insets.bottom + spacing.md }]}>
          <PrimaryButton label="Compartir" variant="ghost" icon="share-outline" style={{ flex: 1 }}
            onPress={() => { void Share.share({ message: buildShareText(summary) }); }} />
          <PrimaryButton label="Listo" icon="checkmark" onPress={onClose} style={{ flex: 1 }} />
        </View>

        <Confetti count={summary.prs.length > 0 ? 64 : 36} />
      </View>
    </Modal>
  );
};

const Stat: React.FC<{ icon: React.ComponentProps<typeof Icon>["name"]; value: string; label: string }> = ({ icon, value, label }) => (
  <View style={s.stat}>
    <Icon name={icon} size={20} color={colors.accent} />
    <Text style={s.statValue}>{value}</Text>
    <Text style={s.statLabel}>{label}</Text>
  </View>
);

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  badge: { width: 72, height: 72, alignItems: "center", justifyContent: "center" },
  title: { color: colors.bright, fontSize: 28, fontFamily: "Inter-ExtraBold", letterSpacing: -0.5, marginTop: spacing.lg },
  sub: { color: colors.textMuted, fontSize: 14, marginTop: 4 },
  bigNumber: { color: colors.bright, fontSize: 64, fontFamily: "Inter-ExtraBold", letterSpacing: -2 },
  bigLabel: { color: colors.textMuted, fontSize: 13, fontFamily: "Inter-SemiBold", marginTop: -4 },
  deltaPill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.xl, marginTop: spacing.md },
  deltaText: { fontSize: 12, fontFamily: "Inter-Bold" },
  statsRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.xl },
  stat: { flex: 1, backgroundColor: colors.bgCard, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, paddingVertical: spacing.md, alignItems: "center", gap: 4 },
  statValue: { color: colors.bright, fontSize: 17, fontFamily: "Inter-ExtraBold" },
  statLabel: { color: colors.textMuted, fontSize: 11, fontFamily: "Inter-SemiBold" },
  section: { color: colors.bright, fontSize: 17, fontFamily: "Inter-Bold", marginTop: spacing.xl, marginBottom: spacing.sm },
  prCard: {
    flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: "#facc1514", borderWidth: 1,
    borderColor: "#facc1544", borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.sm
  },
  prName: { flex: 1, color: colors.bright, fontSize: 14, fontFamily: "Inter-Bold" },
  prValue: { color: colors.prGold, fontSize: 13, fontFamily: "Inter-ExtraBold" },
  exRow: {
    flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.bgCard, borderRadius: radius.lg,
    borderWidth: 1, borderColor: colors.line, padding: spacing.md, marginBottom: spacing.sm
  },
  exName: { color: colors.bright, fontSize: 14, fontFamily: "Inter-Bold" },
  exMeta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  exVol: { color: colors.text, fontSize: 13, fontFamily: "Inter-Bold" },
  footer: {
    position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", gap: spacing.sm, padding: spacing.lg,
    backgroundColor: colors.bg + "f2", borderTopWidth: 1, borderTopColor: colors.line
  }
});
