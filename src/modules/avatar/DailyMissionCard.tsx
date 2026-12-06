/** DailyMissionCard.tsx - "Modo día ocupado": misión diaria escalonada + misiones rápidas (Inicio). */
import React from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { colors, radius, spacing } from "@/theme/colors";
import { Icon } from "@/components/Icon";
import { Chip } from "@/components/ui";
import type { Snapshot } from "@/modules/stats/achievements";
import { BUSY_TIERS, QUICK_MISSIONS, activeMinutes, busyProgress } from "./dailyMission";

export const DailyMissionCard: React.FC<{ snapshot?: Snapshot; today?: string }> = ({ snapshot, today }) => {
  const navigation = useNavigation<any>();
  const minutes = snapshot && today ? activeMinutes(snapshot.setsByDay?.[today], snapshot.freeMinutesByDay?.[today]) : 0;
  const p = busyProgress(minutes);
  const top = BUSY_TIERS[BUSY_TIERS.length - 1].minutes;
  const barPct = Math.min(1, minutes / top);

  const message =
    p.reached < 0
      ? minutes === 0
        ? "¿Día ocupado? 10 minutos mantienen tu progreso. Sin presión."
        : `Faltan ${p.toNext} min para mantener tu progreso hoy.`
      : p.next
        ? `¡${BUSY_TIERS[p.reached].label} hecho! Faltan ${p.toNext} min para ${p.next.label}.`
        : "🔥 ¡Overdrive completado! Día de superación.";

  return (
    <View style={styles.card}>
      <View style={styles.headRow}>
        <Text style={styles.head}>MISIÓN DE HOY</Text>
        <Text style={styles.tag}>Modo día ocupado</Text>
      </View>

      <Text style={styles.minutes}>
        {Math.round(minutes)} <Text style={styles.minutesUnit}>min activos hoy</Text>
      </Text>

      <View style={styles.barBg}>
        <View style={[styles.barFill, { width: `${barPct * 100}%` }]} />
        {BUSY_TIERS.slice(0, -1).map((t) => (
          <View key={t.id} style={[styles.tick, { left: `${(t.minutes / top) * 100}%` }]} />
        ))}
      </View>

      <View style={styles.tiers}>
        {BUSY_TIERS.map((t, i) => {
          const done = i <= p.reached;
          return (
            <View key={t.id} style={[styles.tier, done && styles.tierDone]}>
              <Icon name={(done ? "checkmark" : t.icon) as any} size={16} color={done ? colors.onAccent : colors.accent} />
              <Text style={[styles.tierLabel, done && { color: colors.onAccent }]}>{t.label}</Text>
              <Text style={[styles.tierSub, done && { color: colors.onAccent }]}>{t.minutes} min · +{t.xp} XP</Text>
            </View>
          );
        })}
      </View>

      <Text style={styles.message}>{message}</Text>

      <Text style={styles.sectionHead}>MISIONES RÁPIDAS · 10-15 MIN</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.chipRow}>
          {QUICK_MISSIONS.map((q) => (
            <Chip
              key={q.id} label={`${q.title} · ${q.sub}`} icon={q.icon as any}
              onPress={() => navigation.navigate("FreeExercise", { prefill: q.prefill })}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  card: { backgroundColor: colors.bgCard, borderRadius: radius.xl, padding: spacing.lg, borderWidth: 1, borderColor: colors.dim, marginTop: spacing.sm },
  headRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  head: { color: colors.textMuted, fontSize: 11, fontWeight: "800", letterSpacing: 1 },
  tag: { color: colors.accent, fontSize: 11, fontWeight: "700" },
  minutes: { color: colors.bright, fontFamily: "sans-serif-condensed", fontWeight: "700", fontSize: 34, marginTop: spacing.sm },
  minutesUnit: { color: colors.textMuted, fontSize: 13, fontWeight: "600", fontFamily: undefined },
  barBg: { height: 8, borderRadius: 4, backgroundColor: colors.dim, marginTop: 6, overflow: "hidden" },
  barFill: { height: "100%", backgroundColor: colors.accent },
  tick: { position: "absolute", top: 0, bottom: 0, width: 2, backgroundColor: colors.bgCard },
  tiers: { flexDirection: "row", gap: 8, marginTop: spacing.md },
  tier: { flex: 1, borderRadius: radius.md, padding: 8, backgroundColor: colors.accentDim, alignItems: "center", gap: 2 },
  tierDone: { backgroundColor: colors.accent },
  tierLabel: { color: colors.bright, fontSize: 12, fontWeight: "800" },
  tierSub: { color: colors.textMuted, fontSize: 10, fontWeight: "600", textAlign: "center" },
  message: { color: colors.text, fontSize: 13, marginTop: spacing.md, lineHeight: 18 },
  sectionHead: { color: colors.textMuted, fontSize: 11, fontWeight: "800", letterSpacing: 1, marginTop: spacing.lg, marginBottom: spacing.sm },
  chipRow: { flexDirection: "row", gap: 8 }
});
