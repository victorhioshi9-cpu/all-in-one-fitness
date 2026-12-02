/**
 * Boot.tsx - Primer componente que se registra.
 * Pinta de inmediato una pantalla oscura (nunca más pantalla en blanco) y
 * carga la app completa justo después. Si cargar la app lanza un error,
 * lo muestra en pantalla en vez de dejarla en blanco.
 */
import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, StyleSheet } from "react-native";

export default function Boot() {
  const [Root, setRoot] = useState<React.ComponentType | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Deja que se pinte el primer frame oscuro y luego carga el resto.
    const t = setTimeout(() => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const mod = require("./App");
        setRoot(() => mod.default);
      } catch (e: any) {
        setError((e?.message || String(e)) + "\n\n" + String(e?.stack || "").slice(0, 900));
      }
    }, 30);
    return () => clearTimeout(t);
  }, []);

  if (error) {
    return (
      <ScrollView style={styles.errBox} contentContainerStyle={{ padding: 20, paddingTop: 56 }}>
        <Text style={styles.errTitle}>Error al cargar la app</Text>
        <Text style={styles.errMsg}>{error}</Text>
      </ScrollView>
    );
  }
  if (Root) return <Root />;

  return (
    <View style={styles.boot}>
      <Text style={styles.bootTitle}>TITAN WARRIOR</Text>
      <Text style={styles.bootSub}>Iniciando…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  boot: { flex: 1, backgroundColor: "#0a0607", alignItems: "center", justifyContent: "center" },
  bootTitle: { color: "#f2b230", fontSize: 28, fontWeight: "700", letterSpacing: 3 },
  bootSub: { color: "#a39394", fontSize: 13, marginTop: 8 },
  errBox: { flex: 1, backgroundColor: "#111" },
  errTitle: { color: "#ff5555", fontSize: 18, fontWeight: "700", marginBottom: 10 },
  errMsg: { color: "#fff", fontSize: 13, lineHeight: 18 }
});
