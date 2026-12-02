/**
 * PhotoCompare.tsx - Foto de progreso lado a lado ("antes" vs "ahora").
 * Lee el historial de Análisis físico (AsyncStorage) y deja elegir cualquier par.
 */
import React, { useCallback, useState } from "react";
import { View, Text, Image, Pressable, ScrollView, StyleSheet } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { colors, radius, spacing } from "@/theme/colors";
import { dayDiff, dayKey } from "./days";
import { Icon } from "@/components/Icon";

const KEY = "aio_physique_history";
interface Entry { id: string; date: number; uri: string; subject?: { weightKg: number; heightCm: number } }

export const PhotoCompare: React.FC = () => {
  const navigation = useNavigation<any>();
  const [items, setItems] = useState<Entry[]>([]);
  const [before, setBefore] = useState<string | null>(null);
  const [after, setAfter] = useState<string | null>(null);
  const [slot, setSlot] = useState<"before" | "after">("before");

  useFocusEffect(useCallback(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      const list: Entry[] = raw ? JSON.parse(raw) : [];
      list.sort((a, b) => a.date - b.date);        // antiguo → reciente
      setItems(list);
      setBefore((cur) => (cur && list.some((e) => e.id === cur) ? cur : list[0]?.id ?? null));
      setAfter((cur) => (cur && list.some((e) => e.id === cur) ? cur : list[list.length - 1]?.id ?? null));
    }).catch(() => setItems([]));
  }, []));

  if (items.length < 2) {
    return (
      <View style={{ alignItems: "center", gap: spacing.md }}>
        <Icon name="images-outline" size={30} color={colors.textMuted} />
        <Text style={styles.empty}>Necesitas al menos 2 fotos para comparar. Hazte una cada 3–4 semanas, con la misma luz y pose.</Text>
        <Pressable onPress={() => navigation.navigate("Physique")} style={styles.link}>
          <Text style={styles.linkText}>Ir a Análisis físico</Text>
        </Pressable>
      </View>
    );
  }

  const b = items.find((e) => e.id === before)!;
  const a = items.find((e) => e.id === after)!;
  const days = Math.abs(dayDiff(dayKey(b.date), dayKey(a.date)));
  const dKg = b.subject && a.subject ? a.subject.weightKg - b.subject.weightKg : null;
  const fmt = (e: Entry) => new Date(e.date).toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "2-digit" });

  return (
    <View>
      <View style={styles.row}>
        {[{ e: b, label: "Antes", s: "before" as const }, { e: a, label: "Ahora", s: "after" as const }].map(({ e, label, s }) => (
          <Pressable key={s} onPress={() => setSlot(s)} style={[styles.col, slot === s && styles.colActive]}>
            <Image source={{ uri: e.uri }} style={styles.img} resizeMode="cover" />
            <Text style={styles.colLabel}>{label}</Text>
            <Text style={styles.colSub}>{fmt(e)}{e.subject ? ` · ${Math.round(e.subject.weightKg)} kg` : ""}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.diff}>
        {days} {days === 1 ? "día" : "días"} de diferencia{dKg !== null ? ` · ${dKg > 0 ? "+" : ""}${dKg.toFixed(1)} kg` : ""}
      </Text>
      <Text style={styles.hint}>Toca una foto de arriba y luego elige otra de la tira para cambiarla ({slot === "before" ? "Antes" : "Ahora"} seleccionada).</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, paddingVertical: spacing.sm }}>
        {items.map((e) => {
          const chosen = e.id === before || e.id === after;
          return (
            <Pressable key={e.id} onPress={() => (slot === "before" ? setBefore(e.id) : setAfter(e.id))}>
              <Image source={{ uri: e.uri }} style={[styles.thumb, chosen && { borderColor: colors.accent, borderWidth: 2 }]} />
              <Text style={styles.thumbText}>{new Date(e.date).getDate()}/{new Date(e.date).getMonth() + 1}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.md },
  col: { flex: 1, borderRadius: radius.lg, padding: 4, borderWidth: 2, borderColor: "transparent" },
  colActive: { borderColor: colors.accentDim },
  img: { width: "100%", aspectRatio: 0.72, borderRadius: radius.md, backgroundColor: colors.surface },
  colLabel: { color: colors.bright, fontFamily: "Inter-ExtraBold", marginTop: 6, textAlign: "center" },
  colSub: { color: colors.textMuted, fontSize: 11, textAlign: "center" },
  diff: { color: colors.accent, fontFamily: "Inter-ExtraBold", textAlign: "center", marginTop: spacing.sm },
  hint: { color: colors.textDim, fontSize: 11, textAlign: "center", marginTop: 2 },
  thumb: { width: 54, height: 72, borderRadius: radius.sm, backgroundColor: colors.surface },
  thumbText: { color: colors.textDim, fontSize: 10, textAlign: "center", marginTop: 2 },
  empty: { color: colors.textMuted, textAlign: "center", fontSize: 13, lineHeight: 19 },
  link: { backgroundColor: colors.accentDim, paddingHorizontal: spacing.lg, paddingVertical: 8, borderRadius: radius.xl },
  linkText: { color: colors.accent, fontFamily: "Inter-ExtraBold", fontSize: 13 }
});
