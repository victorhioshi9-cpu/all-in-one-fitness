/** ProfileHeaderCard.tsx - Parte superior del menú "Más": foto, marco actual, progreso y selector de marcos. */
import React, { useEffect } from "react";
import { View, Text, Pressable, Alert, StyleSheet } from "react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { useSettingsStore } from "@/store/settingsStore";
import { useStats } from "@/modules/stats/useStats";
import { Icon } from "@/components/Icon";
import { AvatarFrame } from "./AvatarFrame";
import { useAvatarStore, useActiveFrame } from "./avatarStore";
import { FRAME_TIERS, consistencyDays, nextTier } from "./frames";
import { pickFromGallery, pickFromCamera, type PickResult } from "./pickPhoto";

export const ProfileHeaderCard: React.FC = () => {
  const name = useSettingsStore((s) => s.displayName);
  const { photoUri, tenureDays, selectedFrame, setPhotoFromUri, removePhoto, setTenure, selectFrame } =
    useAvatarStore();
  const active = useActiveFrame();
  const { bundle } = useStats();

  useEffect(() => {
    if (bundle) setTenure(consistencyDays(bundle.snapshot.trainingDays, bundle.today));
  }, [bundle, setTenure]);

  const handle = async (r: PickResult) => {
    if (!r) return;
    if ("error" in r) { Alert.alert("Foto de perfil", r.error); return; }
    try { await setPhotoFromUri(r.uri); } catch { Alert.alert("Foto de perfil", "No se pudo guardar la foto."); }
  };

  const changePhoto = () => {
    const buttons: any[] = [
      { text: "Galería", onPress: async () => handle(await pickFromGallery()) },
      { text: "Cámara", onPress: async () => handle(await pickFromCamera()) }
    ];
    if (photoUri) buttons.push({ text: "Quitar foto", style: "destructive", onPress: () => removePhoto() });
    buttons.push({ text: "Cancelar", style: "cancel" });
    Alert.alert("Foto de perfil", "Elige de dónde tomar tu foto", buttons);
  };

  const nxt = nextTier(tenureDays);
  const prevMin = [...FRAME_TIERS].reverse().find((t) => tenureDays >= t.minDays)?.minDays ?? 0;
  const pct = nxt ? Math.min(100, Math.max(0, ((tenureDays - prevMin) / (nxt.tier.minDays - prevMin)) * 100)) : 100;

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Pressable onPress={changePhoto} accessibilityLabel="Cambiar foto de perfil">
          <AvatarFrame size={92} uri={photoUri} tier={active} initial={name ? name.trim().charAt(0).toUpperCase() : undefined} />
          <View style={styles.cam}><Icon name="mci:camera" size={14} color={colors.onAccent} /></View>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>{name || "Tu perfil"}</Text>
          <Text style={styles.sub}>
            {active ? `Marco ${active.label}` : "Sin marco todavía"} · {tenureDays} {tenureDays === 1 ? "día" : "días"} de constancia
          </Text>
          <View style={styles.barBg}><View style={[styles.barFill, { width: `${pct}%` }]} /></View>
          <Text style={styles.hint}>
            {nxt ? `${nxt.remaining} ${nxt.remaining === 1 ? "día" : "días"} para ${nxt.tier.label}` : "¡Marco máximo conseguido!"}
          </Text>
        </View>
      </View>

      <Text style={styles.sectionLabel}>MIS MARCOS</Text>
      <View style={styles.row}>
        <Pressable style={styles.slot} onPress={() => selectFrame("none")}>
          <AvatarFrame size={44} uri={photoUri} tier={null} initial={name ? name.trim().charAt(0).toUpperCase() : undefined} />
          <Text style={[styles.slotText, selectedFrame === "none" && styles.slotTextOn]}>Ninguno</Text>
        </Pressable>
        {FRAME_TIERS.map((t) => {
          const unlocked = tenureDays >= t.minDays;
          const on = selectedFrame === t.id || (selectedFrame === "auto" && active?.id === t.id);
          return (
            <Pressable
              key={t.id}
              style={[styles.slot, !unlocked && { opacity: 0.35 }]}
              onPress={() => unlocked
                ? selectFrame(t.id)
                : Alert.alert(t.label, `Se desbloquea con ${t.minDays} días de constancia (te faltan ${t.minDays - tenureDays}).`)}
            >
              <AvatarFrame size={44} uri={photoUri} tier={t} initial={name ? name.trim().charAt(0).toUpperCase() : undefined} />
              <Text style={[styles.slotText, on && styles.slotTextOn]} numberOfLines={1}>
                {t.id === "platinum" ? "Platino" : t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable onPress={() => selectFrame("auto")}>
        <Text style={styles.auto}>{selectedFrame === "auto" ? "✓ Automático (el más alto)" : "Usar automático (el más alto)"}</Text>
      </Pressable>
      <Text style={styles.rule}>Constancia = días entrenando sin parar más de 7 días seguidos.</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bgCard, borderRadius: radius.xl, padding: spacing.lg, marginBottom: spacing.lg,
    borderWidth: 1, borderColor: colors.dim
  },
  top: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  cam: {
    position: "absolute", left: 0, bottom: 0, width: 26, height: 26, borderRadius: 13,
    backgroundColor: colors.accent, alignItems: "center", justifyContent: "center"
  },
  name: { color: colors.bright, fontSize: 20, fontWeight: "800" },
  sub: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  barBg: { height: 6, borderRadius: 3, backgroundColor: colors.dim, marginTop: spacing.sm, overflow: "hidden" },
  barFill: { height: 6, backgroundColor: colors.accent },
  hint: { color: colors.accent, fontSize: 12, fontWeight: "700", marginTop: 4 },
  sectionLabel: { color: colors.textMuted, fontSize: 11, fontWeight: "800", letterSpacing: 1, marginTop: spacing.lg, marginBottom: spacing.sm },
  row: { flexDirection: "row", justifyContent: "space-between" },
  slot: { alignItems: "center", width: 52 },
  slotText: { color: colors.textMuted, fontSize: 10, marginTop: 4, fontWeight: "600" },
  slotTextOn: { color: colors.accent, fontWeight: "800" },
  auto: { color: colors.accent, fontSize: 12, fontWeight: "700", marginTop: spacing.md },
  rule: { color: colors.textDim, fontSize: 11, marginTop: 4 }
});
