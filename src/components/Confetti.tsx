/**
 * Confetti.tsx - Lluvia de confeti sin dependencias (Animated de React Native).
 * Se dispara una vez al montarse; no captura toques.
 */
import React, { useEffect, useMemo, useRef } from "react";
import { Animated, Dimensions, Easing, StyleSheet, View } from "react-native";
import { colors } from "@/theme/colors";

const PALETTE = [colors.accent, colors.accentSoft, colors.ember, "#ff7a1a", colors.prGold, colors.ok, colors.bright];

export const Confetti: React.FC<{ count?: number; duration?: number }> = ({ count = 36, duration = 2600 }) => {
  const { width, height } = Dimensions.get("window");
  const pieces = useMemo(
    () => Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      size: 6 + Math.random() * 7,
      color: PALETTE[i % PALETTE.length],
      delay: Math.random() * 500,
      drift: (Math.random() - 0.5) * 120,
      spin: (Math.random() < 0.5 ? -1 : 1) * (240 + Math.random() * 360),
      round: Math.random() < 0.35
    })),
    [count, width]
  );
  const t = useRef(pieces.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    Animated.parallel(
      t.map((v, i) =>
        Animated.timing(v, {
          toValue: 1, duration: duration + Math.random() * 600, delay: pieces[i].delay,
          easing: Easing.out(Easing.quad), useNativeDriver: true
        })
      )
    ).start();
  }, [t, pieces, duration]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute", left: p.x, top: -20, width: p.size, height: p.size * (p.round ? 1 : 1.6),
            borderRadius: p.round ? p.size : 2, backgroundColor: p.color,
            opacity: t[i].interpolate({ inputRange: [0, 0.08, 0.85, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateY: t[i].interpolate({ inputRange: [0, 1], outputRange: [0, height * 0.95] }) },
              { translateX: t[i].interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
              { rotate: t[i].interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${p.spin}deg`] }) }
            ]
          }}
        />
      ))}
    </View>
  );
};
