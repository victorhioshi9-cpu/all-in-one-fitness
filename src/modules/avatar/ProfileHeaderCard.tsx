/** ProfileHeaderCard.tsx - Parte superior del menú "Más": foto, marco actual, progreso y selector de marcos. */
import React, { useEffect, useState } from "react";
import { View, Text, Pressable, Alert, StyleSheet } from "react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { useSettingsStore } from "@/store/settingsStore";
import { useStats } from "@/modules/stats/useStats";
import { Icon } from "@/components/Icon";
import { AvatarFrame } from "./AvatarFrame";
import { useAvatarStore, useActiveFrame, useActiveTitle, useLevel, useRank, useSeasonsDone } from "./avatarStore";
import { SEASON_FRAMES, SEASON_GOAL_DAYS, isSeasonFrameUnlocked } from "./progression";
import { FRAME_TIERS } from "./frames";
import { RANK_NAMES, RANK_XP, rankLook, isMainUnlocked, mainOf } from "./ranks";
import { AttributesRow } from "./AttributesRow";
import { TITLES } from "./titles";
import { EVENT_FRAMES, evaluateEvents } from "./events";
import { ShareProfileModal } from "./ShareProfileModal";
import { pickFromGallery, pickFromCamera, type PickResult } from "./pickPhoto";

export const ProfileHeaderCard: React.FC = () => {
  const name = useSettingsStore((s) => s.displayName);
  const { photoUri, tenureDays, selectedFrame, titleIds, selectedTitle, eventFrames,
    setPhotoFromUri, removePhoto, syncFromStats, selectFrame, selectTitle, loaded } = useAvatarStore();
  const lv = useLevel();
  const rank = useRank();
  const seasonsDone = useSeasonsDone();
  const active = useActiveFrame();
  const title = useActiveTitle();
  const { bundle } = useStats();
  const [shareOpen, setShareOpen] = useState(false);
  const events = bundle ? evaluateEvents(bundle.snapshot, bundle.today) : [];

  useEffect(() => {
    if (!bundle || !loaded || typeof syncFromStats !== "function") return;
    try { syncFromStats(bundle.snapshot, bundle.today, bundle.healthLoaded); }
    catch (e) { console.warn("[avatar] sync falló:", e); }
  }, [bundle, loaded, syncFromStats]);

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

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Pressable onPress={changePhoto} accessibilityLabel="Cambiar foto de perfil">
          <AvatarFrame size={92} level={lv.level} uri={photoUri} tier={active} initial={name ? name.trim().charAt(0).toUpperCase() : undefined} />
          <View style={styles.cam}><Icon name="mci:camera" size={14} color={colors.onAccent} /></View>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>{name || "Tu perfil"}</Text>
          <Text style={styles.title} numberOfLines={1}>{title.label}</Text>
          <Text style={styles.lvlLine}>Nivel {lv.level} · {lv.xp.toLocaleString("es-PE")} XP</Text>
          <View style={styles.barBg}><View style={[styles.barFill, { width: `${lv.pct * 100}%`, backgroundColor: colors.ember }]} /></View>
          <Text style={styles.sub}>
            Rango {rank.name} · {tenureDays} {tenureDays === 1 ? "día" : "días"} de constancia
          </Text>
          <View style={styles.barBg}><View style={[styles.barFill, { width: `${rank.pct * 100}%` }]} /></View>
          <Text style={styles.hint}>
            {rank.isMax || rank.toNext === null
              ? "¡Rango máximo: Titán I!"
              : `${rank.toNext.toLocaleString("es-PE")} XP para ${rank.nextName}`}
          </Text>
        </View>
      </View>

      <Text style={styles.sectionLabel}>ATRIBUTOS</Text>
      <AttributesRow />

      <Text style={styles.sectionLabel}>MIS MARCOS</Text>
      <View style={styles.row}>
        <Pressable style={styles.slot} onPress={() => selectFrame("none")}>
          <AvatarFrame size={44} uri={photoUri} tier={null} initial={name ? name.trim().charAt(0).toUpperCase() : undefined} />
          <Text style={[styles.slotText, selectedFrame === "none" && styles.slotTextOn]}>Ninguno</Text>
        </Pressable>
        {RANK_NAMES.map((rankLabel, m) => {
          const unlocked = isMainUnlocked(m, rank.index);
          const look = rankLook(m);
          const on = selectedFrame === look.id || (selectedFrame === "auto" && mainOf(rank.index) === m);
          const need = RANK_XP[m * 3];
          return (
            <Pressable
              key={look.id}
              style={[styles.slot, !unlocked && { opacity: 0.35 }]}
              onPress={() => unlocked
                ? selectFrame(look.id)
                : Alert.alert(rankLabel, `Se desbloquea al llegar a ${rankLabel} III (${need.toLocaleString("es-PE")} XP). Te faltan ${Math.max(0, need - lv.xp).toLocaleString("es-PE")} XP.`)}
            >
              <AvatarFrame size={44} animate={false} uri={photoUri} tier={look} initial={name ? name.trim().charAt(0).toUpperCase() : undefined} />
              <Text style={[styles.slotText, on && styles.slotTextOn]} numberOfLines={1}>{rankLabel}</Text>
            </Pressable>
          );
        })}
        {EVENT_FRAMES.filter((e) => eventFrames.includes(e.id)).map((e) => (
          <Pressable key={e.id} style={styles.slot} onPress={() => selectFrame(e.id)}>
            <AvatarFrame size={44} animate={false} uri={photoUri} tier={e} initial={name ? name.trim().charAt(0).toUpperCase() : undefined} />
            <Text style={[styles.slotText, selectedFrame === e.id && styles.slotTextOn]} numberOfLines={1}>{e.label}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable onPress={() => selectFrame("auto")}>
        <Text style={styles.auto}>{selectedFrame === "auto" ? "✓ Automático (el más alto)" : "Usar automático (el más alto)"}</Text>
      </Pressable>

      <Text style={styles.sectionLabel}>MARCOS DE CONSTANCIA</Text>
      <View style={styles.row}>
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
              <AvatarFrame size={44} animate={false} uri={photoUri} tier={t} initial={name ? name.trim().charAt(0).toUpperCase() : undefined} />
              <Text style={[styles.slotText, on && styles.slotTextOn]} numberOfLines={1}>
                {`${t.minDays} días`}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.sectionLabel}>MARCOS DE TEMPORADA</Text>
      <View style={styles.row}>
        {SEASON_FRAMES.map((f) => {
          const unlocked = isSeasonFrameUnlocked(f, seasonsDone);
          const on = selectedFrame === f.id;
          return (
            <Pressable
              key={f.id}
              style={[styles.slot, !unlocked && { opacity: 0.35 }]}
              onPress={() => unlocked
                ? selectFrame(f.id)
                : Alert.alert(f.label, `Se desbloquea al completar ${f.needs} ${f.needs === 1 ? "temporada" : "temporadas"} (${SEASON_GOAL_DAYS} días entrenados de 28 cada una). Llevas ${seasonsDone}.`)}
            >
              <AvatarFrame size={44} animate={false} uri={photoUri} tier={f} initial={name ? name.trim().charAt(0).toUpperCase() : undefined} />
              <Text style={[styles.slotText, on && styles.slotTextOn]} numberOfLines={1}>{f.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.sectionLabel}>MARCOS ESPECIALES</Text>
      {events.filter((r) => r.done || r.active || r.def.kind === "milestone").map((r) => (
        <View key={r.def.id} style={styles.evRow}>
          <AvatarFrame size={36} animate={false} uri={photoUri} tier={r.def} initial={name ? name.trim().charAt(0).toUpperCase() : undefined} />
          <View style={{ flex: 1 }}>
            <Text style={styles.evName}>{r.def.label}{r.done ? "  ✓" : ""}</Text>
            <Text style={styles.evDesc}>
              {r.done ? "Conseguido: es tuyo para siempre" : `${r.def.desc} · ${Math.min(r.count, r.def.goal)}/${r.def.goal}${r.daysLeft !== null ? ` · quedan ${r.daysLeft} d` : ""}`}
            </Text>
          </View>
        </View>
      ))}

      <Text style={styles.sectionLabel}>MIS TÍTULOS</Text>
      <View style={styles.chips}>
        {TITLES.map((t) => {
          const unlocked = titleIds.includes(t.id);
          const on = selectedTitle === t.id || (selectedTitle === "auto" && title.id === t.id);
          return (
            <Pressable
              key={t.id}
              style={[styles.chip, on && styles.chipOn, !unlocked && { opacity: 0.35 }]}
              onPress={() => unlocked ? selectTitle(t.id) : Alert.alert(t.label, `Cómo conseguirlo: ${t.hint}.`)}
            >
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{unlocked ? t.label : `🔒 ${t.label}`}</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable onPress={() => selectTitle("auto")}>
        <Text style={styles.auto}>{selectedTitle === "auto" ? "✓ Título automático (el más alto)" : "Usar título automático (el más alto)"}</Text>
      </Pressable>
      <Pressable style={[styles.shareBtn, !bundle && { opacity: 0.5 }]} disabled={!bundle} onPress={() => setShareOpen(true)}>
        <Icon name="mci:share-variant" size={16} color={colors.onAccent} />
        <Text style={styles.shareText}>Compartir mi perfil</Text>
      </Pressable>
      <ShareProfileModal visible={shareOpen} onClose={() => setShareOpen(false)} snapshot={bundle?.snapshot} />
      <Text style={styles.rule}>Rango = XP acumulada: sube con todo lo que haces (incluidos tus ejercicios libres) y nunca baja.</Text>
      <Text style={styles.rule}>Constancia = días entrenando sin parar más de 7 días seguidos (marcos de constancia).</Text>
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
    position: "absolute", right: 0, top: 0, width: 26, height: 26, borderRadius: 13,
    backgroundColor: colors.accent, alignItems: "center", justifyContent: "center"
  },
  name: { color: colors.bright, fontSize: 20, fontWeight: "800" },
  title: { color: colors.accent, fontSize: 13, fontWeight: "800", marginTop: 1 },
  lvlLine: { color: colors.bright, fontSize: 12, fontWeight: "700", marginTop: 4 },
  sub: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  barBg: { height: 6, borderRadius: 3, backgroundColor: colors.dim, marginTop: spacing.sm, overflow: "hidden" },
  barFill: { height: 6, backgroundColor: colors.accent },
  hint: { color: colors.accent, fontSize: 12, fontWeight: "700", marginTop: 4 },
  sectionLabel: { color: colors.textMuted, fontSize: 11, fontWeight: "800", letterSpacing: 1, marginTop: spacing.lg, marginBottom: spacing.sm },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  slot: { alignItems: "center", width: 52 },
  slotText: { color: colors.textMuted, fontSize: 10, marginTop: 4, fontWeight: "600" },
  slotTextOn: { color: colors.accent, fontWeight: "800" },
  auto: { color: colors.accent, fontSize: 12, fontWeight: "700", marginTop: spacing.md },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: { borderRadius: radius.xl, borderWidth: 1, borderColor: colors.dim, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: colors.surface },
  chipOn: { borderColor: colors.accent, backgroundColor: colors.accentDim },
  chipText: { color: colors.textMuted, fontSize: 12, fontWeight: "600" },
  chipTextOn: { color: colors.accent, fontWeight: "800" },
  evRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: 6 },
  evName: { color: colors.bright, fontSize: 13, fontWeight: "800" },
  evDesc: { color: colors.textMuted, fontSize: 11, marginTop: 1 },
  shareBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.accent,
    borderRadius: radius.xl, paddingVertical: 11, marginTop: spacing.lg
  },
  shareText: { color: colors.onAccent, fontWeight: "800", fontSize: 14 },
  rule: { color: colors.textDim, fontSize: 11, marginTop: 4 }
});
