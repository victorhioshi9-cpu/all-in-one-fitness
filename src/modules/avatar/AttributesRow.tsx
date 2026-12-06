/** AttributesRow.tsx - Atributos tipo RPG: Fuerza, Resistencia y Disciplina, cada uno con su nivel. */
import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { Icon } from "@/components/Icon";
import { useAttributes } from "./avatarStore";

export const AttributesRow: React.FC = () => {
  const attrs = useAttributes();
  const firstEmpty = attrs.find((a) => a.points === 0);
  return (
    <View>
      <View style={styles.row}>
        {attrs.map((a) => (
          <View key={a.def.id} style={styles.cell}>
            <View style={styles.head}>
              <Icon name={a.def.icon as any} size={14} color={colors.accent} />
              <Text style={styles.name} numberOfLines={1}>{a.def.label}</Text>
            </View>
            <Text style={styles.level}>Nv {a.level}</Text>
            <View style={styles.barBg}><View style={[styles.barFill, { width: `${a.pct * 100}%` }]} /></View>
            <Text style={styles.sub} numberOfLines={1}>
              {a.points === 0 ? "Sin datos aún" : `${a.toNext.toLocaleString("es-PE")} pts`}
            </Text>
          </View>
        ))}
      </View>
      <Text style={styles.hint}>
        {firstEmpty ? `${firstEmpty.def.label}: ${firstEmpty.def.empty.toLowerCase()}.` : "Cada atributo sube por separado: siempre hay un frente que avanza."}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.sm },
  cell: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.sm, borderWidth: 1, borderColor: colors.line },
  head: { flexDirection: "row", alignItems: "center", gap: 4 },
  name: { color: colors.textMuted, fontSize: 11, fontWeight: "700", flexShrink: 1 },
  level: { color: colors.bright, fontFamily: "sans-serif-condensed", fontWeight: "700", fontSize: 22, marginTop: 2 },
  barBg: { height: 5, borderRadius: 3, backgroundColor: colors.dim, marginTop: 4, overflow: "hidden" },
  barFill: { height: "100%", backgroundColor: colors.accent },
  sub: { color: colors.textDim, fontSize: 9, marginTop: 4 },
  hint: { color: colors.textDim, fontSize: 11, marginTop: spacing.sm }
});
