/**
 * AchievementsScreen.tsx - Racha y logros con progreso visual.
 */
import React, { useMemo, useState } from "react";
import { View, Text, ScrollView, StyleSheet } from "react-native";
import { colors, radius, spacing, type } from "@/theme/colors";
import { Card, SectionHeader, Chip, ProgressRing } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { useStats, useAchievements } from "./useStats";
import { lastNDays, dayLetter } from "./days";
import type { AchGroup, AchievementState, Tier } from "./achievements";

const TIER_COLOR: Record<Tier, string> = { bronce: "#cd7f32", plata: "#cbd5e1", oro: "#facc15" };
const MILESTONES = [3, 7, 14, 30, 60, 100];
const GROUPS: (AchGroup | "Todos")[] = ["Todos", "Constancia", "Fuerza", "Actividad", "Descanso", "Nutrición"];

export const AchievementsScreen: React.FC = () => {
  const { bundle } = useStats();
  const { states } = useAchievements(bundle);
  const [group, setGroup] = useState<AchGroup | "Todos">("Todos");

  const streak = bundle?.streak ?? { current: 0, best: 0 };
  const next = MILESTONES.find((m) => m > streak.current) ?? streak.current + 30;
  const week = useMemo(() => (bundle ? lastNDays(bundle.today, 7) : []), [bundle]);

  const filtered = states.filter((a) => group === "Todos" || a.def.group === group);
  const inProgress = filtered.filter((a) => !a.unlocked && a.progress > 0).sort((a, b) => b.progress - a.progress);
  const done = filtered.filter((a) => a.unlocked).sort((a, b) => (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0));
  const todo = filtered.filter((a) => !a.unlocked && a.progress === 0);
  const total = states.filter((a) => a.unlocked).length;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Racha */}
      <Card elevated style={styles.hero}>
        <ProgressRing
          size={124} stroke={12}
          progress={streak.current / next}
          gradient={["#f59e0b", "#ef4444"]}
          label={`${streak.current}`}
          sublabel={streak.current === 1 ? "día" : "días"}
        />
        <View style={{ flex: 1 }}>
          <Text style={styles.overline}>RACHA ACTUAL</Text>
          <Text style={styles.heroTitle}>
            {streak.current === 0 ? "Empieza hoy" : `${streak.current} ${streak.current === 1 ? "día" : "días"} seguidos`}
          </Text>
          <Text style={styles.heroSub}>
            Faltan {Math.max(0, next - streak.current)} para llegar a {next}.{"\n"}Tu mejor racha: {streak.best}.
          </Text>
        </View>
      </Card>

      {/* Últimos 7 días */}
      {week.length > 0 && (
        <View style={styles.week}>
          {week.map((k) => {
            const on = bundle!.snapshot.trainingDays.has(k);
            return (
              <View key={k} style={{ alignItems: "center", gap: 4 }}>
                <View style={[styles.dot, on && styles.dotOn]}>
                  {on && <Icon name="checkmark" size={14} color="#08080c" />}
                </View>
                <Text style={styles.dayText}>{dayLetter(k)}</Text>
              </View>
            );
          })}
        </View>
      )}

      <SectionHeader title={`Logros · ${total}/${states.length}`} />
      <View style={styles.chips}>
        {GROUPS.map((g) => <Chip key={g} label={g} active={group === g} onPress={() => setGroup(g)} />)}
      </View>

      {inProgress.length > 0 && <Text style={styles.subTitle}>EN PROGRESO</Text>}
      {inProgress.map((a) => <AchCard key={a.def.id} a={a} />)}
      {done.length > 0 && <Text style={styles.subTitle}>DESBLOQUEADOS</Text>}
      {done.map((a) => <AchCard key={a.def.id} a={a} />)}
      {todo.length > 0 && <Text style={styles.subTitle}>POR EMPEZAR</Text>}
      {todo.map((a) => <AchCard key={a.def.id} a={a} />)}
      {states.length === 0 && <Text style={styles.empty}>Cargando logros…</Text>}
    </ScrollView>
  );
};

const AchCard: React.FC<{ a: AchievementState }> = ({ a }) => {
  const c = a.unlocked ? TIER_COLOR[a.def.tier] : colors.textDim;
  const shown = Math.min(a.value, a.def.target);
  return (
    <View style={[styles.ach, a.unlocked && { borderColor: c + "88" }]}>
      <View style={[styles.achIcon, { backgroundColor: a.unlocked ? c + "26" : colors.surface }]}>
        <Icon name={a.def.icon} size={22} color={c} />
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.achTitleRow}>
          <Text style={[styles.achTitle, !a.unlocked && { color: colors.text }]}>{a.def.title}</Text>
          {a.unlocked && <Icon name="checkmark-circle" size={16} color={colors.ok} />}
        </View>
        <Text style={styles.achDesc}>{a.def.desc}</Text>
        {!a.unlocked ? (
          <View style={{ marginTop: 6 }}>
            <View style={styles.track}>
              <View style={{ width: `${Math.max(2, a.progress * 100)}%`, height: "100%", backgroundColor: colors.accent, borderRadius: 4 }} />
            </View>
            <Text style={styles.achProg}>{Math.round(shown).toLocaleString("es-PE")} / {a.def.target.toLocaleString("es-PE")} {a.def.unit ?? ""}</Text>
          </View>
        ) : a.unlockedAt ? (
          <Text style={styles.achProg}>Logrado el {new Date(a.unlockedAt).toLocaleDateString("es-PE", { day: "numeric", month: "short" })}</Text>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: 60 },
  hero: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  overline: { ...type.overline, color: colors.accent },
  heroTitle: { ...type.title, color: colors.bright, marginTop: 4 },
  heroSub: { color: colors.textMuted, fontSize: 13, marginTop: 6, lineHeight: 19 },
  week: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing.lg, paddingHorizontal: spacing.sm },
  dot: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.dim, alignItems: "center", justifyContent: "center" },
  dotOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  dayText: { color: colors.textMuted, fontSize: 11, fontFamily: "Inter-Bold" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.sm },
  subTitle: { ...type.overline, color: colors.textMuted, marginTop: spacing.lg, marginBottom: spacing.sm },
  ach: { flexDirection: "row", gap: spacing.md, backgroundColor: colors.bgCard, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.line },
  achIcon: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  achTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  achTitle: { color: colors.bright, fontSize: 15, fontFamily: "Inter-ExtraBold" },
  achDesc: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  track: { height: 6, backgroundColor: colors.dim, borderRadius: 4, overflow: "hidden" },
  achProg: { color: colors.textDim, fontSize: 11, marginTop: 4, fontFamily: "Inter-SemiBold" },
  empty: { color: colors.textMuted, textAlign: "center", marginTop: spacing.xl }
});
