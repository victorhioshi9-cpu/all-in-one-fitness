/**
 * VoiceGuide.tsx - Hoja con todas las palabras que entiende el coach.
 */
import React from "react";
import { Modal, View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { colors, radius, spacing, type } from "@/theme/colors";
import { Icon } from "@/components/Icon";
import { VOICE_GUIDE, VOICE_TIPS } from "./voiceGuide";

export const VoiceGuide: React.FC<{ visible: boolean; onClose: () => void }> = ({ visible, onClose }) => (
  <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
    <View style={styles.backdrop}>
      <View style={styles.sheet}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>🎙 Comandos de voz</Text>
            <Text style={styles.subtitle}>Di cualquiera de estas frases (o parecidas)</Text>
          </View>
          <Pressable onPress={onClose} hitSlop={12} style={styles.closeBtn}>
            <Icon name="close" size={20} color={colors.bright} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
          {VOICE_GUIDE.map((g) => (
            <View key={g.title} style={styles.group}>
              <View style={styles.groupHead}>
                <Icon name={g.icon} size={16} color={colors.accent} />
                <Text style={styles.groupTitle}>{g.title.toUpperCase()}</Text>
              </View>
              {g.items.map((it, i) => (
                <View key={i} style={styles.item}>
                  <View style={styles.chips}>
                    {it.say.map((s) => (
                      <View key={s} style={styles.chip}><Text style={styles.chipText}>“{s}”</Text></View>
                    ))}
                  </View>
                  <Text style={styles.does}>
                    {it.does}
                    {it.ctx === "rest" ? "  (durante el descanso)" : it.ctx === "menu" ? "  (en la lista)" : ""}
                  </Text>
                </View>
              ))}
            </View>
          ))}

          <View style={styles.tips}>
            <Text style={styles.tipsTitle}>CONSEJOS</Text>
            {VOICE_TIPS.map((t) => (
              <View key={t} style={styles.tipRow}>
                <Text style={styles.tipDot}>•</Text>
                <Text style={styles.tipText}>{t}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      </View>
    </View>
  </Modal>
);

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "88%", padding: spacing.lg, borderWidth: 1, borderColor: colors.line },
  header: { flexDirection: "row", alignItems: "center", marginBottom: spacing.md },
  title: { ...type.title, color: colors.bright },
  subtitle: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  closeBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  group: { marginTop: spacing.lg },
  groupHead: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: spacing.sm },
  groupTitle: { ...type.overline, color: colors.accent },
  item: { backgroundColor: colors.bgCard, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.line },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { backgroundColor: colors.accentDim, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.xl },
  chipText: { color: colors.accent, fontWeight: "800", fontSize: 13 },
  does: { color: colors.text, fontSize: 13, marginTop: 8, lineHeight: 18 },
  tips: { marginTop: spacing.xl, backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md },
  tipsTitle: { ...type.overline, color: colors.textMuted, marginBottom: spacing.sm },
  tipRow: { flexDirection: "row", gap: 8, marginBottom: 6 },
  tipDot: { color: colors.accent, fontWeight: "900" },
  tipText: { color: colors.text, flex: 1, fontSize: 13, lineHeight: 18 }
});
