/** FrameUnlockModal.tsx - Celebración al desbloquear un marco nuevo (confeti + vibración). */
import React, { useEffect } from "react";
import { Modal, View, Text, Pressable, Vibration, StyleSheet } from "react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { Confetti } from "@/components/Confetti";
import { useSettingsStore } from "@/store/settingsStore";
import { AvatarFrame } from "./AvatarFrame";
import { useAvatarStore } from "./avatarStore";
import { tierById } from "./frames";

export const FrameUnlockModal: React.FC = () => {
  const pending = useAvatarStore((s) => s.pendingFrame);
  const days = useAvatarStore((s) => s.tenureDays);
  const uri = useAvatarStore((s) => s.photoUri);
  const dismiss = useAvatarStore((s) => s.dismissCelebration);
  const selectFrame = useAvatarStore((s) => s.selectFrame);
  const name = useSettingsStore((s) => s.displayName);
  const tier = pending ? tierById(pending) : null;

  useEffect(() => {
    if (tier) { try { Vibration.vibrate([0, 80, 60, 160]); } catch { /* sin permiso de vibración */ } }
  }, [tier]);

  if (!tier) return null;
  return (
    <Modal transparent animationType="fade" visible onRequestClose={dismiss} statusBarTranslucent>
      <View style={styles.overlay}>
        <Confetti count={60} />
        <View style={[styles.card, { borderColor: tier.rings[0] }]}>
          <Text style={styles.kicker}>¡MARCO DESBLOQUEADO!</Text>
          <View style={{ marginVertical: spacing.lg }}>
            <AvatarFrame size={150} uri={uri} tier={tier} initial={name ? name.trim().charAt(0).toUpperCase() : undefined} />
          </View>
          <Text style={[styles.title, { color: tier.rings[0] }]}>{tier.label.toUpperCase()}</Text>
          <Text style={styles.sub}>{days} días de constancia. ¡Sigue así!</Text>
          <Pressable style={styles.primary} onPress={() => { selectFrame("auto"); dismiss(); }}>
            <Text style={styles.primaryText}>Lucirlo</Text>
          </Pressable>
          <Pressable onPress={dismiss} hitSlop={10}>
            <Text style={styles.secondary}>Cerrar</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.85)", alignItems: "center", justifyContent: "center", padding: spacing.lg },
  card: {
    width: "100%", maxWidth: 360, backgroundColor: colors.bgCard, borderRadius: radius.xl, borderWidth: 2,
    padding: spacing.xl, alignItems: "center"
  },
  kicker: { color: colors.accent, fontWeight: "800", letterSpacing: 1.5, fontSize: 13 },
  title: { fontSize: 30, fontWeight: "900", letterSpacing: 1, textAlign: "center" },
  sub: { color: colors.textMuted, fontSize: 14, marginTop: 4, marginBottom: spacing.lg, textAlign: "center" },
  primary: { backgroundColor: colors.accent, borderRadius: radius.xl, paddingVertical: 12, paddingHorizontal: 40 },
  primaryText: { color: colors.onAccent, fontWeight: "800", fontSize: 16 },
  secondary: { color: colors.textMuted, marginTop: spacing.md, fontWeight: "600" }
});
