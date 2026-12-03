/** WeeklyChallengesCard.tsx - Nivel/XP y retos de la semana (Inicio). */
import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { Icon } from "@/components/Icon";
import type { Snapshot } from "@/modules/stats/achievements";
import { useLevel } from "./avatarStore";
import { evaluateChallenges, weekDaysLeft, hasStepsData, hasSleepData, PERFECT_WEEK_XP } from "./challenges";

export const WeeklyChallengesCard: React.FC<{ snapshot?: Snapshot; today?: string }> = ({ snapshot, today }) => {
  const lv = useLevel();
  const results = snapshot && today ? evaluateChallenges(snapshot, today) : [];
  const left = today ? weekDaysLeft(today) : null;
  const doneCount = results.filter((r) => r.done).length;
  const noHealth = !!snapshot && !hasStepsData(snapshot) && !hasSleepData(snapshot);

  return (
    <View style={styles.card}>
      <View style={styles.levelRow}>
        <View style={styles.badge}><Text style={styles.badgeText}>{lv.level}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.levelTitle}>Nivel {lv.level}</Text>
          <View style={styles.barBg}><View style={[styles.barFill, { width: `${lv.pct * 100}%` }]} /></View>
          <Text style={styles.xpText}>{lv.xp.toLocaleString("es-PE")} XP · faltan {lv.toNext.toLocaleString("es-PE")} para el nivel {lv.level + 1}</Text>
        </View>
      </View>

      <View style={styles.headRow}>
        <Text style={styles.head}>RETOS DE LA SEMANA</Text>
        {left !== null && <Text style={styles.left}>{left === 0 ? "Termina hoy" : `Termina en ${left} ${left === 1 ? "día" : "días"}`}</Text>}
      </View>

      {results.map((r) => (
        <View key={r.def.id} style={styles.item}>
          <View style={[styles.icon, r.done && styles.iconDone]}>
            <Icon name={r.done ? "checkmark" : r.def.icon} size={18} color={r.done ? colors.onAccent : colors.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.itemTop}>
              <Text style={[styles.itemTitle, r.done && { color: colors.accent }]}>{r.def.title}</Text>
              <Text style={styles.itemXp}>+{r.def.xp} XP</Text>
            </View>
            <View style={styles.barBgSm}><View style={[styles.barFill, { width: `${r.progress * 100}%` }]} /></View>
            <Text style={styles.itemDesc}>{r.def.desc} · {Math.min(r.value, r.def.target)}/{r.def.target}</Text>
          </View>
        </View>
      ))}

      {noHealth && (
        <Text style={styles.note}>Con Health Connect conectado se añaden retos de pasos y sueño.</Text>
      )}

      {results.length > 0 && (
        <Text style={styles.perfect}>
          {doneCount === results.length
            ? "🏆 ¡Semana perfecta completada!"
            : `Completa los ${results.length} retos y gana +${PERFECT_WEEK_XP} XP extra (${doneCount}/${results.length})`}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { backgroundColor: colors.bgCard, borderRadius: radius.xl, padding: spacing.lg, borderWidth: 1, borderColor: colors.dim, marginTop: spacing.sm },
  levelRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  badge: { width: 54, height: 54, borderRadius: 27, borderWidth: 3, borderColor: colors.accent, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  badgeText: { color: colors.accent, fontSize: 24, fontWeight: "900" },
  levelTitle: { color: colors.bright, fontSize: 17, fontWeight: "800" },
  barBg: { height: 8, borderRadius: 4, backgroundColor: colors.dim, marginTop: 6, overflow: "hidden" },
  barBgSm: { height: 5, borderRadius: 3, backgroundColor: colors.dim, marginTop: 6, overflow: "hidden" },
  barFill: { height: "100%", backgroundColor: colors.accent },
  xpText: { color: colors.textMuted, fontSize: 11, marginTop: 4 },
  headRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: spacing.lg, marginBottom: spacing.sm },
  head: { color: colors.textMuted, fontSize: 11, fontWeight: "800", letterSpacing: 1 },
  left: { color: colors.accent, fontSize: 11, fontWeight: "700" },
  item: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accentDim, alignItems: "center", justifyContent: "center" },
  iconDone: { backgroundColor: colors.accent },
  itemTop: { flexDirection: "row", justifyContent: "space-between" },
  itemTitle: { color: colors.bright, fontWeight: "700", fontSize: 14 },
  itemXp: { color: colors.accent, fontWeight: "800", fontSize: 12 },
  itemDesc: { color: colors.textMuted, fontSize: 11, marginTop: 3 },
  note: { color: colors.textDim, fontSize: 11, marginTop: spacing.sm, textAlign: "center" },
  perfect: { color: colors.accent, fontSize: 12, fontWeight: "700", marginTop: spacing.md, textAlign: "center" }
});
