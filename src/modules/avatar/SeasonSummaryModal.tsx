/** SeasonSummaryModal.tsx - Resumen visual de una temporada cerrada, compartible como imagen. */
import React, { useEffect, useRef, useState } from "react";
import { Modal, View, Text, Pressable, Alert, StyleSheet, ScrollView } from "react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { Chip } from "@/components/ui";
import { useAvatarStore, useRank } from "./avatarStore";
import { seasonInfo, shiftDay } from "./progression";
import { loadPRs, startOfDayMs, type PRRow } from "./prQuery";
import { shareViewAsImage } from "./shareImage";

const fmtVolume = (kg: number): string =>
  kg >= 1000 ? `${(kg / 1000).toLocaleString("es-PE", { maximumFractionDigits: 1 })} t` : `${Math.round(kg)} kg`;

export const SeasonSummaryModal: React.FC<{ visible: boolean; index: number | null; onClose: () => void }> = ({
  visible, index, onClose
}) => {
  const log = useAvatarStore((s) => s.seasonLog);
  const opts = useAvatarStore((s) => s.share);
  const setOpt = useAvatarStore((s) => s.setShareOption);
  const rank = useRank();
  const ref = useRef<View>(null);
  const [busy, setBusy] = useState(false);
  const [prs, setPrs] = useState<PRRow[]>([]);
  const sum = index !== null ? log[String(index)] : undefined;
  const sumIndex = sum?.index;

  useEffect(() => {
    if (!visible || !sum) return;
    let alive = true;
    loadPRs(startOfDayMs(sum.start), startOfDayMs(shiftDay(sum.end, 1))).then((r) => { if (alive) setPrs(r); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, sumIndex]);

  if (!sum) return null;
  const range = seasonInfo(sum.start).rangeLabel;
  const accent = sum.completed ? colors.accent : colors.line;

  const share = async () => {
    setBusy(true);
    const r = await shareViewAsImage(ref);
    setBusy(false);
    if (r.error) Alert.alert("Compartir", r.error);
  };

  const tiles: { label: string; value: string }[] = [
    { label: "SERIES", value: String(sum.sets) },
    { label: "MINUTOS", value: String(sum.minutes) },
    { label: "MEJOR RACHA", value: `${sum.bestRun} d` },
    { label: "RETOS", value: String(sum.challenges + sum.perfectWeeks) },
    { label: "RÉCORDS", value: String(prs.length) }
  ];
  if (opts.volume) tiles.splice(2, 0, { label: "VOLUMEN", value: fmtVolume(sum.volumeKg) });

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View ref={ref} collapsable={false} style={[styles.card, { borderColor: accent }]}>
            <Text style={styles.brand}>TITAN WARRIOR</Text>
            <Text style={styles.kicker}>TEMPORADA {sum.number}</Text>
            <Text style={styles.range}>{range}</Text>

            <Text style={styles.big}>{sum.daysTrained}<Text style={styles.bigOf}>/{sum.goalDays}</Text></Text>
            <Text style={styles.bigLabel}>DÍAS ENTRENADOS</Text>
            <View style={styles.barBg}>
              <View style={[styles.barFill, { width: `${Math.min(1, sum.daysTrained / sum.goalDays) * 100}%` }]} />
            </View>
            <Text style={[styles.badge, sum.completed && { color: colors.accent }]}>
              {sum.completed ? "✓ META CUMPLIDA" : "Cada día cuenta"}
            </Text>

            <View style={styles.grid}>
              {tiles.map((t) => (
                <View key={t.label} style={styles.tile}>
                  <Text style={styles.tileValue}>{t.value}</Text>
                  <Text style={styles.tileLabel}>{t.label}</Text>
                </View>
              ))}
            </View>

            {prs.length > 0 && (
              <View style={styles.prBox}>
                <Text style={styles.prHead}>NUEVOS RÉCORDS</Text>
                {prs.slice(0, 3).map((p, i) => (
                  <Text key={`${p.name}-${i}`} style={styles.prLine} numberOfLines={1}>
                    {p.name} · {Math.round(p.value)} kg
                  </Text>
                ))}
              </View>
            )}

            <Text style={styles.footer}>
              {opts.rank ? `Rango ${rank.name} · nunca baja` : "El rango nunca baja"}
            </Text>
          </View>

          <Text style={styles.privacyHead}>MOSTRAR EN LA TARJETA</Text>
          <View style={styles.chipRow}>
            <Chip label="Rango" active={opts.rank} onPress={() => setOpt("rank", !opts.rank)} />
            <Chip label="Volumen (kg)" active={opts.volume} onPress={() => setOpt("volume", !opts.volume)} />
          </View>

          <Pressable style={styles.primary} onPress={share} disabled={busy}>
            <Text style={styles.primaryText}>{busy ? "Preparando…" : "Compartir"}</Text>
          </Pressable>
          <Pressable onPress={onClose} hitSlop={10}>
            <Text style={styles.close}>Cerrar</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.9)" },
  scroll: { alignItems: "center", justifyContent: "center", flexGrow: 1, padding: spacing.lg },
  card: {
    width: 330, backgroundColor: colors.bgElevated, borderRadius: radius.xl, borderWidth: 2,
    paddingVertical: spacing.xl, paddingHorizontal: spacing.lg, alignItems: "center"
  },
  brand: { color: colors.textMuted, fontSize: 11, fontWeight: "800", letterSpacing: 3 },
  kicker: { color: colors.accent, fontFamily: "sans-serif-condensed", fontWeight: "700", fontSize: 32, letterSpacing: 1, marginTop: spacing.md },
  range: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  big: { color: colors.bright, fontFamily: "sans-serif-condensed", fontWeight: "700", fontSize: 64, marginTop: spacing.md },
  bigOf: { color: colors.textMuted, fontSize: 28 },
  bigLabel: { color: colors.textMuted, fontSize: 11, fontWeight: "800", letterSpacing: 1.5, marginTop: -4 },
  barBg: { width: "100%", height: 8, borderRadius: 4, backgroundColor: colors.dim, marginTop: spacing.md, overflow: "hidden" },
  barFill: { height: "100%", backgroundColor: colors.accent },
  badge: { color: colors.textMuted, fontSize: 13, fontWeight: "800", marginTop: spacing.sm, letterSpacing: 1 },
  grid: { flexDirection: "row", flexWrap: "wrap", width: "100%", marginTop: spacing.md },
  tile: { width: "33.33%", alignItems: "center", paddingVertical: spacing.sm },
  tileValue: { color: colors.bright, fontSize: 20, fontWeight: "900" },
  tileLabel: { color: colors.textMuted, fontSize: 9, fontWeight: "700", letterSpacing: 0.8, marginTop: 2 },
  prBox: { width: "100%", backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.sm, marginTop: spacing.sm },
  prHead: { color: colors.prGold, fontSize: 10, fontWeight: "800", letterSpacing: 1, marginBottom: 2 },
  prLine: { color: colors.text, fontSize: 12 },
  footer: { color: colors.textDim, fontSize: 11, marginTop: spacing.md },
  privacyHead: { color: colors.textMuted, fontSize: 11, fontWeight: "800", letterSpacing: 1, marginTop: spacing.lg },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: spacing.sm, justifyContent: "center" },
  primary: { backgroundColor: colors.accent, borderRadius: radius.xl, paddingVertical: 13, paddingHorizontal: 56, marginTop: spacing.lg },
  primaryText: { color: colors.onAccent, fontWeight: "800", fontSize: 16 },
  close: { color: colors.textMuted, marginTop: spacing.md, fontWeight: "600" }
});
