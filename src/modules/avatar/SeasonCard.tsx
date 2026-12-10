/** SeasonCard.tsx - Temporada de 28 días (Inicio): progreso, meta y resumen de la temporada anterior. */
import React, { useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { Icon } from "@/components/Icon";
import type { Snapshot } from "@/modules/stats/achievements";
import { useAvatarStore } from "./avatarStore";
import { seasonInfo, summarizeSeason, SEASON_COMPLETE_XP } from "./progression";
import { SeasonSummaryModal } from "./SeasonSummaryModal";

export const SeasonCard: React.FC<{ snapshot?: Snapshot; today?: string }> = ({ snapshot, today }) => {
  const claimed = useAvatarStore((s) => s.claimed);
  const log = useAvatarStore((s) => s.seasonLog);
  const [open, setOpen] = useState<number | null>(null);
  if (!snapshot || !today) return null;

  const info = seasonInfo(today);
  const cur = summarizeSeason(info.index, {
    trainingDays: snapshot.trainingDays, setsByDay: snapshot.setsByDay, volumeByDay: snapshot.volumeByDay,
    minutesByDay: snapshot.freeMinutesByDay, claimed
  });
  const lastIdx = Object.keys(log).map(Number).sort((a, b) => b - a)[0];
  const last = lastIdx !== undefined ? log[String(lastIdx)] : undefined;
  const pct = Math.min(1, cur.daysTrained / cur.goalDays);

  return (
    <View style={styles.card}>
      <View style={styles.headRow}>
        <Text style={styles.head}>{info.label.toUpperCase()}</Text>
        <Text style={styles.range}>{info.rangeLabel}</Text>
      </View>
      <Text style={styles.days}>
        {cur.daysTrained}<Text style={styles.daysOf}> / {cur.goalDays} días</Text>
      </Text>
      <View style={styles.barBg}><View style={[styles.barFill, { width: `${pct * 100}%` }]} /></View>
      <Text style={styles.msg}>
        {cur.completed
          ? `¡Meta cumplida! +${SEASON_COMPLETE_XP} XP al cerrar la temporada.`
          : `Día ${info.dayOfSeason} de 28 · quedan ${info.daysLeft}. Cada día cuenta, sin presión.`}
      </Text>
      <Text style={styles.note}>El rango es permanente: la temporada no lo toca.</Text>

      {last && (
        <Pressable style={styles.lastRow} onPress={() => setOpen(last.index)}>
          <Icon name="trophy" size={16} color={last.completed ? colors.prGold : colors.textMuted} />
          <Text style={styles.lastText} numberOfLines={1}>
            Temporada {last.number}: {last.daysTrained} días{last.completed ? " · ¡completada!" : ""}
          </Text>
          <Text style={styles.link}>Ver resumen</Text>
        </Pressable>
      )}
      <SeasonSummaryModal visible={open !== null} index={open} onClose={() => setOpen(null)} />
    </View>
  );
};

const styles = StyleSheet.create({
  card: { backgroundColor: colors.bgCard, borderRadius: radius.xl, padding: spacing.lg, borderWidth: 1, borderColor: colors.dim, marginTop: spacing.sm },
  headRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  head: { color: colors.textMuted, fontSize: 11, fontWeight: "800", letterSpacing: 1 },
  range: { color: colors.accent, fontSize: 11, fontWeight: "700" },
  days: { color: colors.bright, fontFamily: "sans-serif-condensed", fontWeight: "700", fontSize: 34, marginTop: spacing.sm },
  daysOf: { color: colors.textMuted, fontSize: 14, fontWeight: "600", fontFamily: undefined },
  barBg: { height: 8, borderRadius: 4, backgroundColor: colors.dim, marginTop: 6, overflow: "hidden" },
  barFill: { height: "100%", backgroundColor: colors.accent },
  msg: { color: colors.text, fontSize: 13, marginTop: spacing.md, lineHeight: 18 },
  note: { color: colors.textDim, fontSize: 11, marginTop: 4 },
  lastRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.line },
  lastText: { color: colors.text, fontSize: 13, flex: 1 },
  link: { color: colors.accent, fontSize: 12, fontWeight: "700" }
});
