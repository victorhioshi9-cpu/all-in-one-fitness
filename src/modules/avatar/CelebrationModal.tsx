/** CelebrationModal.tsx - Celebraciones en cola: rango, marco nuevo, subida de nivel y retos completados. */
import React, { useEffect } from "react";
import { Modal, View, Text, Pressable, Vibration, StyleSheet } from "react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { Confetti } from "@/components/Confetti";
import { Icon } from "@/components/Icon";
import { useSettingsStore } from "@/store/settingsStore";
import { AvatarFrame } from "./AvatarFrame";
import { useAvatarStore } from "./avatarStore";
import { tierById } from "./frames";
import { rankLookForIndex, RANK_NAMES, mainOf } from "./ranks";
import { eventById } from "./events";
import { SEASON_COMPLETE_XP } from "./progression";

export const CelebrationModal: React.FC = () => {
  const ev = useAvatarStore((s) => s.queue[0]);
  const qlen = useAvatarStore((s) => s.queue.length);
  const days = useAvatarStore((s) => s.tenureDays);
  const xp = useAvatarStore((s) => s.xp);
  const seasonLog = useAvatarStore((s) => s.seasonLog);
  const uri = useAvatarStore((s) => s.photoUri);
  const dismiss = useAvatarStore((s) => s.dismissCelebration);
  const selectFrame = useAvatarStore((s) => s.selectFrame);
  const name = useSettingsStore((s) => s.displayName);
  const initial = name ? name.trim().charAt(0).toUpperCase() : undefined;

  useEffect(() => {
    if (ev) { try { Vibration.vibrate([0, 80, 60, 160]); } catch { /* sin permiso de vibración */ } }
  }, [ev, qlen]);

  if (!ev) return null;

  let kicker = "", big = "", sub = "", cta = "Genial", border: string = colors.accent;
  let visual: React.ReactNode = null;

  if (ev.type === "frame") {
    const tier = tierById(ev.frame);
    if (!tier) { dismiss(); return null; }
    border = tier.rings[0];
    kicker = "¡MARCO DESBLOQUEADO!";
    big = tier.label.toUpperCase();
    sub = `${days} días de constancia. ¡Sigue así!`;
    cta = "Lucirlo";
    visual = <AvatarFrame size={150} uri={uri} tier={tier} initial={initial} />;
  } else if (ev.type === "rank") {
    const look = rankLookForIndex(ev.index);
    const newMain = ev.index % 3 === 0; // escalón III = entras a un rango principal nuevo
    border = look.rings[0];
    kicker = newMain ? "¡NUEVO RANGO!" : "¡SUBISTE DE ESCALÓN!";
    big = look.label.toUpperCase();
    sub = newMain
      ? `Desbloqueaste el marco ${RANK_NAMES[mainOf(ev.index)]}. ¡Es tuyo para siempre!`
      : `${xp.toLocaleString("es-PE")} XP acumulada. Tu rango nunca baja.`;
    cta = "Lucirlo";
    visual = <AvatarFrame size={150} uri={uri} tier={look} initial={initial} />;
  } else if (ev.type === "season") {
    const sum = seasonLog[String(ev.index)];
    border = colors.accent;
    kicker = "¡CERRÓ LA TEMPORADA!";
    big = `TEMPORADA ${ev.index + 1}`;
    sub = sum
      ? `${sum.daysTrained} de ${sum.goalDays} días entrenados. ${sum.completed ? `¡Meta cumplida! +${SEASON_COMPLETE_XP} XP.` : "Cada día cuenta: empieza una temporada nueva."} Tu rango no cambia.`
      : "Empieza una temporada nueva. Tu rango no cambia.";
    cta = "¡Genial!";
    visual = (
      <View style={styles.levelBadge}>
        <Icon name="trophy" size={64} color={colors.prGold} />
      </View>
    );
  } else if (ev.type === "comeback") {
    border = colors.accent;
    kicker = "¡BIENVENIDO DE VUELTA!";
    big = `+${ev.xp} XP`;
    sub = `Volviste tras ${ev.rest} días de descanso. Tu rango y tu XP siguen intactos.`;
    cta = "¡A darle!";
    visual = (
      <View style={styles.levelBadge}>
        <Icon name="flame" size={64} color={colors.accent} />
      </View>
    );
  } else if (ev.type === "event") {
    const e = eventById(ev.id);
    if (!e) { dismiss(); return null; }
    border = e.rings[0];
    kicker = "¡MARCO ESPECIAL!";
    big = e.label.toUpperCase();
    sub = `${e.desc}. ¡Es tuyo para siempre!`;
    cta = "Lucirlo";
    visual = <AvatarFrame size={150} uri={uri} tier={e} initial={initial} />;
  } else if (ev.type === "level") {
    kicker = "¡SUBISTE DE NIVEL!";
    big = `NIVEL ${ev.level}`;
    sub = `${xp.toLocaleString("es-PE")} XP en total`;
    visual = (
      <View style={styles.levelBadge}>
        <Text style={styles.levelNum}>{ev.level}</Text>
      </View>
    );
  } else {
    kicker = "¡RETO COMPLETADO!";
    big = `+${ev.xp} XP`;
    sub = ev.label;
    visual = (
      <View style={styles.levelBadge}>
        <Icon name="trophy" size={64} color={colors.prGold} />
      </View>
    );
  }

  return (
    <Modal transparent animationType="fade" visible onRequestClose={dismiss} statusBarTranslucent>
      <View style={styles.overlay}>
        <Confetti key={`${ev.type}-${qlen}`} count={60} />
        <View style={[styles.card, { borderColor: border }]}>
          <Text style={styles.kicker}>{kicker}</Text>
          <View style={{ marginVertical: spacing.lg }}>{visual}</View>
          <Text style={[styles.title, { color: border }]}>{big}</Text>
          <Text style={styles.sub}>{sub}</Text>
          <Pressable
            style={styles.primary}
            onPress={() => { if (ev.type === "frame" || ev.type === "rank") selectFrame("auto"); else if (ev.type === "event") selectFrame(ev.id); dismiss(); }}
          >
            <Text style={styles.primaryText}>{cta}</Text>
          </Pressable>
          {(ev.type === "frame" || ev.type === "event" || ev.type === "rank") && (
            <Pressable onPress={dismiss} hitSlop={10}>
              <Text style={styles.secondary}>Cerrar</Text>
            </Pressable>
          )}
          {qlen > 1 && <Text style={styles.more}>{qlen - 1} más por ver</Text>}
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
  secondary: { color: colors.textMuted, marginTop: spacing.md, fontWeight: "600" },
  more: { color: colors.textDim, fontSize: 11, marginTop: spacing.md },
  levelBadge: {
    width: 130, height: 130, borderRadius: 65, borderWidth: 4, borderColor: colors.accent,
    backgroundColor: colors.surface, alignItems: "center", justifyContent: "center"
  },
  levelNum: { color: colors.accent, fontSize: 64, fontWeight: "900" }
});
