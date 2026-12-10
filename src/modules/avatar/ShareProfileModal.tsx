/** ShareProfileModal.tsx - Tarjeta de perfil para compartir como imagen. TÚ eliges qué datos mostrar. */
import React, { useRef, useState } from "react";
import { Modal, View, Text, Pressable, Alert, StyleSheet, ScrollView } from "react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { useSettingsStore } from "@/store/settingsStore";
import type { Snapshot } from "@/modules/stats/achievements";
import { Chip } from "@/components/ui";
import { AvatarFrame } from "./AvatarFrame";
import { useAvatarStore, useActiveFrame, useActiveTitle, useLevel, useRank, useAttributes } from "./avatarStore";
import { SHARE_LABELS } from "./shareOptions";
import { shareViewAsImage } from "./shareImage";

const fmtVolume = (kg: number): string =>
  kg >= 1000 ? `${(kg / 1000).toLocaleString("es-PE", { maximumFractionDigits: 1 })} t` : `${Math.round(kg)} kg`;

export const ShareProfileModal: React.FC<{ visible: boolean; onClose: () => void; snapshot?: Snapshot }> = ({
  visible, onClose, snapshot
}) => {
  const name = useSettingsStore((s) => s.displayName);
  const uri = useAvatarStore((s) => s.photoUri);
  const tenure = useAvatarStore((s) => s.tenureDays);
  const opts = useAvatarStore((s) => s.share);
  const setOpt = useAvatarStore((s) => s.setShareOption);
  const frame = useActiveFrame();
  const title = useActiveTitle();
  const lv = useLevel();
  const rank = useRank();
  const attrs = useAttributes();
  const ref = useRef<View>(null);
  const [busy, setBusy] = useState(false);

  // El marco y el nivel revelan el rango/nivel: si los ocultas, la tarjeta también oculta su insignia.
  const shownFrame = opts.rank ? frame : null;
  const accent = shownFrame?.rings[0] ?? colors.accent;
  const shownName = opts.name && name ? name : "Atleta";
  const initial = opts.name && name ? name.trim().charAt(0).toUpperCase() : "T";

  const share = async () => {
    setBusy(true);
    const r = await shareViewAsImage(ref);
    setBusy(false);
    if (r.error) Alert.alert("Compartir", r.error);
  };

  const stats: { label: string; value: string }[] = [];
  if (opts.stats) {
    stats.push({ label: "ENTRENOS", value: String(snapshot?.trainingDays.size ?? 0) });
    stats.push({ label: "MEJOR RACHA", value: `${snapshot?.streak.best ?? 0} d` });
    stats.push({ label: "CONSTANCIA", value: `${tenure} d` });
  }
  if (opts.volume) stats.push({ label: "VOLUMEN", value: fmtVolume(snapshot?.totalVolume ?? 0) });

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Lo que se captura como imagen */}
          <View ref={ref} collapsable={false} style={[styles.card, { borderColor: accent }]}>
            <Text style={styles.brand}>TITAN WARRIOR</Text>
            <View style={{ marginVertical: spacing.lg }}>
              <AvatarFrame
                size={150} level={opts.level ? lv.level : undefined} uri={opts.photo ? uri : null}
                tier={shownFrame} initial={initial}
              />
            </View>
            <Text style={styles.name} numberOfLines={1}>{shownName}</Text>
            <Text style={[styles.title, { color: accent }]}>{title.label}</Text>
            {opts.level && <Text style={styles.level}>Nivel {lv.level} · {lv.xp.toLocaleString("es-PE")} XP</Text>}
            {opts.rank && <Text style={styles.frame}>Rango {rank.name}</Text>}

            {opts.attrs && (
              <View style={styles.attrRow}>
                {attrs.map((a) => (
                  <View key={a.def.id} style={styles.attrCell}>
                    <Text style={styles.attrLevel}>Nv {a.level}</Text>
                    <Text style={styles.attrName}>{a.def.label.toUpperCase()}</Text>
                  </View>
                ))}
              </View>
            )}

            {stats.length > 0 && (
              <View style={styles.grid}>
                {stats.map((s) => (
                  <View key={s.label} style={styles.stat}>
                    <Text style={styles.statValue}>{s.value}</Text>
                    <Text style={styles.statLabel}>{s.label}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Privacidad: qué aparece en la imagen */}
          <Text style={styles.privacyHead}>MOSTRAR EN LA TARJETA</Text>
          <View style={styles.chipRow}>
            {SHARE_LABELS.map((o) => (
              <Chip key={o.key} label={o.label} active={opts[o.key]} onPress={() => setOpt(o.key, !opts[o.key])} />
            ))}
          </View>
          <Text style={styles.privacyHint}>Lo que desactives no aparece en la imagen que compartes.</Text>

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
  name: { color: colors.bright, fontSize: 26, fontWeight: "900", maxWidth: 290 },
  title: { fontSize: 15, fontWeight: "800", marginTop: 2 },
  level: { color: colors.bright, fontSize: 13, fontWeight: "700", marginTop: 6 },
  frame: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  attrRow: { flexDirection: "row", marginTop: spacing.md, width: "100%", gap: 6 },
  attrCell: { flex: 1, alignItems: "center", backgroundColor: colors.surface, borderRadius: radius.md, paddingVertical: 6 },
  attrLevel: { color: colors.accent, fontSize: 16, fontWeight: "900" },
  attrName: { color: colors.textMuted, fontSize: 8, fontWeight: "700", letterSpacing: 0.5, marginTop: 1 },
  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: spacing.lg, width: "100%" },
  stat: { width: "50%", alignItems: "center", paddingVertical: spacing.sm },
  statValue: { color: colors.bright, fontSize: 22, fontWeight: "900" },
  statLabel: { color: colors.textMuted, fontSize: 10, fontWeight: "700", letterSpacing: 1, marginTop: 2 },
  privacyHead: { color: colors.textMuted, fontSize: 11, fontWeight: "800", letterSpacing: 1, marginTop: spacing.lg },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: spacing.sm, justifyContent: "center", maxWidth: 340 },
  privacyHint: { color: colors.textDim, fontSize: 11, marginTop: spacing.sm },
  primary: { backgroundColor: colors.accent, borderRadius: radius.xl, paddingVertical: 13, paddingHorizontal: 56, marginTop: spacing.lg },
  primaryText: { color: colors.onAccent, fontWeight: "800", fontSize: 16 },
  close: { color: colors.textMuted, marginTop: spacing.md, fontWeight: "600" }
});
