/** GhostCard.tsx - Modo fantasma: tú contra tu propio historial de hace 2-4 semanas (Progreso). */
import React, { useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { Icon } from "@/components/Icon";
import type { Snapshot } from "@/modules/stats/achievements";
import { compareGhost, shiftDay, type GhostMetric } from "./progression";
import { loadPRs, startOfDayMs, type PRRow } from "./prQuery";

const fmtValue = (m: GhostMetric, v: number): string => {
  if (m.id === "volume") return v >= 1000 ? `${(v / 1000).toLocaleString("es-PE", { maximumFractionDigits: 1 })} t` : `${Math.round(v)} kg`;
  if (m.id === "minutes") return `${Math.round(v)} min`;
  return String(Math.round(v));
};

export const GhostCard: React.FC<{ snapshot?: Snapshot; today?: string }> = ({ snapshot, today }) => {
  const [prs, setPrs] = useState<PRRow[]>([]);
  const result = useMemo(() => {
    if (!snapshot || !today) return null;
    return compareGhost({
      today, trainingDays: snapshot.trainingDays, setsByDay: snapshot.setsByDay,
      volumeByDay: snapshot.volumeByDay, minutesByDay: snapshot.freeMinutesByDay
    });
  }, [snapshot, today]);

  useEffect(() => {
    if (!today) return;
    let alive = true;
    loadPRs(startOfDayMs(shiftDay(today, -6))).then((r) => { if (alive) setPrs(r); });
    return () => { alive = false; };
  }, [today]);

  if (!result) return null;

  return (
    <View style={styles.card}>
      <View style={styles.headRow}>
        <Icon name="sparkles" size={16} color={colors.accent} />
        <Text style={styles.head}>MODO FANTASMA</Text>
        <Text style={styles.sub}>tú vs tú · últimos 7 días</Text>
      </View>
      <Text style={styles.headline}>{result.headline}</Text>

      {result.hasHistory && result.metrics.map((m) => (
        <View key={m.id} style={styles.row}>
          <Text style={styles.label}>{m.label}</Text>
          <Text style={styles.values}>
            {fmtValue(m, m.now)} <Text style={styles.ghost}>vs {fmtValue(m, m.ghost)}</Text>
          </Text>
          <Text style={[styles.delta, m.state === "up" && { color: colors.ok }]}>
            {m.state === "up" ? `▲ ${m.deltaPct === null ? "nuevo" : `+${m.deltaPct}%`}` : m.state === "down" ? `▼ ${Math.abs(m.deltaPct ?? 0)}%` : "="}
          </Text>
        </View>
      ))}

      {result.best && result.tone === "up" && (
        <Text style={styles.best}>Mejor frente: {result.best.label}{result.best.deltaPct !== null ? ` (+${result.best.deltaPct}%)` : ""}</Text>
      )}

      {prs.length > 0 && (
        <View style={styles.prBox}>
          <Text style={styles.prHead}>NUEVOS RÉCORDS ESTA SEMANA</Text>
          {prs.slice(0, 3).map((p, i) => (
            <Text key={`${p.name}-${i}`} style={styles.prLine} numberOfLines={1}>{p.name} · {Math.round(p.value)} kg</Text>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { backgroundColor: colors.bgCard, borderRadius: radius.xl, padding: spacing.lg, borderWidth: 1, borderColor: colors.dim, marginTop: spacing.sm, marginBottom: spacing.sm },
  headRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  head: { color: colors.textMuted, fontSize: 11, fontWeight: "800", letterSpacing: 1 },
  sub: { color: colors.textDim, fontSize: 11, marginLeft: "auto" },
  headline: { color: colors.text, fontSize: 14, lineHeight: 20, marginTop: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", marginTop: spacing.sm, gap: 8 },
  label: { color: colors.textMuted, fontSize: 12, flex: 1.2 },
  values: { color: colors.bright, fontSize: 13, fontWeight: "700", flex: 1.4, textAlign: "right" },
  ghost: { color: colors.textDim, fontSize: 11, fontWeight: "500" },
  delta: { color: colors.textMuted, fontSize: 12, fontWeight: "700", width: 64, textAlign: "right" },
  best: { color: colors.accent, fontSize: 12, fontWeight: "700", marginTop: spacing.md },
  prBox: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.sm, marginTop: spacing.md },
  prHead: { color: colors.prGold, fontSize: 10, fontWeight: "800", letterSpacing: 1, marginBottom: 2 },
  prLine: { color: colors.text, fontSize: 12 }
});
