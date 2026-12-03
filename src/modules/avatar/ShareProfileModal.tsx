/** ShareProfileModal.tsx - Tarjeta de perfil (foto, marco, nivel, racha, récords) para compartir como imagen. */
import React, { useRef, useState } from "react";
import { Modal, View, Text, Pressable, Alert, StyleSheet, ScrollView } from "react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { useSettingsStore } from "@/store/settingsStore";
import type { Snapshot } from "@/modules/stats/achievements";
import { AvatarFrame } from "./AvatarFrame";
import { useAvatarStore, useActiveFrame, useActiveTitle, useLevel } from "./avatarStore";
import { shareViewAsImage } from "./shareImage";

const fmtVolume = (kg: number): string =>
  kg >= 1000 ? `${(kg / 1000).toLocaleString("es-PE", { maximumFractionDigits: 1 })} t` : `${Math.round(kg)} kg`;

export const ShareProfileModal: React.FC<{ visible: boolean; onClose: () => void; snapshot?: Snapshot }> = ({
  visible, onClose, snapshot
}) => {
  const name = useSettingsStore((s) => s.displayName);
  const uri = useAvatarStore((s) => s.photoUri);
  const tenure = useAvatarStore((s) => s.tenureDays);
  const frame = useActiveFrame();
  const title = useActiveTitle();
  const lv = useLevel();
  const ref = useRef<View>(null);
  const [busy, setBusy] = useState(false);
  const accent = frame?.rings[0] ?? colors.accent;
  const initial = name ? name.trim().charAt(0).toUpperCase() : undefined;

  const share = async () => {
    setBusy(true);
    const r = await shareViewAsImage(ref);
    setBusy(false);
    if (r.error) Alert.alert("Compartir", r.error);
  };

  const stats: { label: string; value: string }[] = [
    { label: "ENTRENOS", value: String(snapshot?.trainingDays.size ?? 0) },
    { label: "MEJOR RACHA", value: `${snapshot?.streak.best ?? 0} d` },
    { label: "CONSTANCIA", value: `${tenure} d` },
    { label: "VOLUMEN", value: fmtVolume(snapshot?.totalVolume ?? 0) }
  ];

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Lo que se captura como imagen */}
          <View ref={ref} collapsable={false} style={[styles.card, { borderColor: accent }]}>
            <Text style={styles.brand}>ALL-IN-ONE FITNESS</Text>
            <View style={{ marginVertical: spacing.lg }}>
              <AvatarFrame size={150} level={lv.level} uri={uri} tier={frame} initial={initial} />
            </View>
            <Text style={styles.name} numberOfLines={1}>{name || "Atleta"}</Text>
            <Text style={[styles.title, { color: accent }]}>{title.label}</Text>
            <Text style={styles.level}>Nivel {lv.level} · {lv.xp.toLocaleString("es-PE")} XP</Text>
            {frame && <Text style={styles.frame}>Marco {frame.label}</Text>}

            <View style={styles.grid}>
              {stats.map((s) => (
                <View key={s.label} style={styles.stat}>
                  <Text style={styles.statValue}>{s.value}</Text>
                  <Text style={styles.statLabel}>{s.label}</Text>
                </View>
              ))}
            </View>
          </View>

          <Pressable style={[styles.primary, busy && { opacity: 0.6 }]} onPress={share} disabled={busy}>
            <Text style={styles.primaryText}>{busy ? "Creando imagen…" : "Compartir"}</Text>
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
  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: spacing.lg, width: "100%" },
  stat: { width: "50%", alignItems: "center", paddingVertical: spacing.sm },
  statValue: { color: colors.bright, fontSize: 22, fontWeight: "900" },
  statLabel: { color: colors.textMuted, fontSize: 10, fontWeight: "700", letterSpacing: 1, marginTop: 2 },
  primary: { backgroundColor: colors.accent, borderRadius: radius.xl, paddingVertical: 13, paddingHorizontal: 56, marginTop: spacing.lg },
  primaryText: { color: colors.onAccent, fontWeight: "800", fontSize: 16 },
  close: { color: colors.textMuted, marginTop: spacing.md, fontWeight: "600" }
});
