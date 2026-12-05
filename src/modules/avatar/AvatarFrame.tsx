/** AvatarFrame.tsx - Foto circular con marco (anillos + brillo). Platino, Titán y los marcos especiales brillan en movimiento. */
import React, { useEffect, useRef } from "react";
import { View, Image, Text, Animated, Easing, StyleSheet } from "react-native";
import { colors } from "@/theme/colors";
import { Icon } from "@/components/Icon";
import type { FrameLook } from "./frames";

const RING_W = 3;
const ROMAN: Record<number, string> = { 3: "III", 2: "II", 1: "I" };

interface Props {
  size: number;
  uri: string | null;
  tier: FrameLook | null;
  initial?: string;
  /** false = sin animación (miniaturas). */
  animate?: boolean;
  /** Nivel: se muestra como insignia (solo en tamaños grandes). */
  level?: number;
}

export const AvatarFrame: React.FC<Props> = ({ size, uri, tier, initial, animate = true, level }) => {
  const rings = tier?.rings ?? [];
  const pad = rings.length ? rings.length * RING_W + 2 : 2;
  const photo = size - pad * 2;
  const gem = Math.max(14, Math.round(size * 0.3));
  const fancy = !!tier?.animated && animate;

  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!fancy) return;
    try {
      const a = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 3200, easing: Easing.linear, useNativeDriver: true }));
      const b = Animated.loop(Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true })
      ]));
      a.start(); b.start();
      return () => { try { a.stop(); b.stop(); } catch { /* ignorar */ } };
    } catch (e) {
      console.warn("[avatar] animación del marco falló:", e);
    }
  }, [fancy, spin, pulse]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  const spark = Math.max(5, Math.round(size * 0.09));
  const halo = Math.max(2, Math.round(size * 0.08));
  // Subrango: el brillo del marco crece de III a I (micro-ajuste visual de cada escalón).
  const glowBoost = tier?.sub === 1 ? 1.3 : tier?.sub === 2 ? 1 : tier?.sub === 3 ? 0.75 : 1;

  return (
    <View
      style={[
        { width: size, height: size },
        tier && !fancy && {
          shadowColor: tier.glow, shadowOffset: { width: 0, height: 0 },
          shadowOpacity: tier.sub ? Math.min(1, 0.7 * glowBoost) : 0.9,
          shadowRadius: tier.sub ? Math.round(10 * glowBoost) : 10
        }
      ]}
    >
      {fancy && tier && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute", top: -halo, left: -halo, right: -halo, bottom: -halo,
            borderRadius: (size + halo * 2) / 2, backgroundColor: tier.glow,
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.12 * glowBoost, 0.42 * glowBoost] })
          }}
        />
      )}
      {rings.map((c, i) => (
        <View
          key={i}
          style={{
            position: "absolute", top: i * RING_W, left: i * RING_W, right: i * RING_W, bottom: i * RING_W,
            borderRadius: size / 2, borderWidth: RING_W, borderColor: c
          }}
        />
      ))}
      <View
        style={[
          styles.photoWrap,
          { top: pad, left: pad, width: photo, height: photo, borderRadius: photo / 2 }
        ]}
      >
        {uri ? (
          <Image source={{ uri }} style={{ width: photo, height: photo }} resizeMode="cover" />
        ) : initial ? (
          <Text style={[styles.initial, { fontSize: photo * 0.45 }]}>{initial}</Text>
        ) : (
          <Icon name="person" size={photo * 0.55} color={colors.textMuted} />
        )}
      </View>
      {fancy && tier && (
        <Animated.View
          pointerEvents="none"
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, transform: [{ rotate }] }}
        >
          <View style={[styles.spark, { width: spark, height: spark, borderRadius: spark / 2, left: size / 2 - spark / 2, top: RING_W / 2 - spark / 2 + 1, backgroundColor: "#ffffff", shadowColor: tier.glow }]} />
          {tier.id === "platinum" && (
            <View style={[styles.spark, { width: spark, height: spark, borderRadius: spark / 2, left: size / 2 - spark / 2, bottom: RING_W / 2 - spark / 2 + 1, backgroundColor: "#c4b5fd", shadowColor: tier.glow }]} />
          )}
        </Animated.View>
      )}
      {level !== undefined && size >= 70 && (
        <View style={[styles.lvl, { minWidth: gem, height: gem, borderRadius: gem / 2 }]}>
          <Text style={[styles.lvlText, { fontSize: gem * 0.55 }]}>{level}</Text>
        </View>
      )}
      {tier?.sub && size >= 56 && (
        <View style={[styles.subBadge, { minWidth: gem, height: gem, borderRadius: gem / 2, borderColor: tier.rings[0] }]}>
          <Text style={[styles.subText, { fontSize: gem * 0.5, color: tier.glow }]}>{ROMAN[tier.sub]}</Text>
        </View>
      )}
      {tier?.gem && (
        <View
          style={[
            styles.gem, { width: gem, height: gem, borderRadius: gem / 2, borderColor: tier.rings[0] },
            // con insignia de subrango abajo a la derecha, la gema pasa arriba a la derecha
            tier.sub && size >= 56 ? { bottom: undefined, top: -2 } : null
          ]}
        >
          <Icon name={(tier.badge ?? "mci:diamond-stone") as any} size={gem * 0.65} color={tier.glow} />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  photoWrap: {
    position: "absolute", overflow: "hidden", backgroundColor: colors.surface,
    alignItems: "center", justifyContent: "center"
  },
  initial: { color: colors.accent, fontWeight: "800" },
  spark: { position: "absolute", shadowOpacity: 1, shadowRadius: 6, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
  lvl: {
    position: "absolute", left: -2, bottom: -2, backgroundColor: colors.accent, paddingHorizontal: 4,
    borderWidth: 1.5, borderColor: colors.bg, alignItems: "center", justifyContent: "center"
  },
  lvlText: { color: colors.onAccent, fontWeight: "900" },
  gem: {
    position: "absolute", right: -2, bottom: -2, backgroundColor: colors.bg,
    borderWidth: 1.5, alignItems: "center", justifyContent: "center"
  },
  subBadge: {
    position: "absolute", right: -2, bottom: -2, backgroundColor: colors.bg, paddingHorizontal: 3,
    borderWidth: 1.5, alignItems: "center", justifyContent: "center"
  },
  subText: { fontWeight: "900", letterSpacing: 0.5 }
});
