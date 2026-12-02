/**
 * BrandSplash.tsx - Pantalla de marca mientras arrancan fuentes/servicios
 * (continúa visualmente el splash nativo: mismo fondo y logo).
 */
import React, { useEffect, useRef } from "react";
import { Animated, Easing, Image, StyleSheet, Text, View } from "react-native";
import { colors } from "@/theme/colors";

export const BrandSplash: React.FC<{ subtitle?: string }> = ({ subtitle = "Entrena. Mide. Mejora." }) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v]);
  return (
    <View style={styles.root}>
      <Animated.View
        style={{
          alignItems: "center", opacity: v,
          transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }]
        }}
      >
        <Image source={require("../../assets/icon.png")} style={styles.logo} />
        <Text style={styles.name}>All-in-One Fitness</Text>
        <Text style={styles.sub}>{subtitle}</Text>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#08080c", alignItems: "center", justifyContent: "center" },
  logo: { width: 112, height: 112, borderRadius: 26 },
  name: { color: "#fff", fontSize: 24, marginTop: 22, fontFamily: "Inter-ExtraBold", letterSpacing: -0.3 },
  sub: { color: colors.textMuted, fontSize: 13, marginTop: 6 }
});
