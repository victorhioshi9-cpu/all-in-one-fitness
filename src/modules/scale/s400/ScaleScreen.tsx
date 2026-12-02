/**
 * ScaleScreen.tsx
 * ----------------------------------------------------------------------------
 * Pantalla de conexión a la báscula Xiaomi S400 por Bluetooth.
 *
 * Flujo:
 * 1. Usuario pega el token BLE de la báscula (se guarda cifrado en el teléfono)
 * 2. App valida el token
 * 3. App escanea y conecta a la S400 por Bluetooth
 * 4. Usuario se sube a la báscula
 * 5. App muestra peso en tiempo real + composición corporal completa
 */

import React, { useState, useEffect, useRef, useCallback } from "react";
import { View, Text, StyleSheet, Pressable, TextInput, ScrollView, ActivityIndicator, Alert, AppState, PermissionsAndroid, Platform } from "react-native";
import { BleManager, State as BluetoothState } from "react-native-ble-plx";
import { colors, spacing, radius } from "@/theme/colors";
import * as SecureStore from "expo-secure-store";
import { findScale, connectAndAuth, subscribeToData, disconnect, type S400Connection } from "./s400Auth";
import { parseLiveFrame, parseFinalFrame, type S400Event, type S400BodyComposition } from "./s400Parser";
import { useSettingsStore } from "@/store/settingsStore";

type ConnectionState = "idle" | "logging_in" | "scanning" | "connecting" | "connected" | "measuring" | "done";

const TOKEN_KEY = "s400_ble_token";
const MAC_KEY = "s400_mac";

/** Pide en tiempo de ejecución los permisos Bluetooth que exige Android. */
async function ensureBlePermissions(): Promise<boolean> {
  if (Platform.OS !== "android") return true;
  const api = Number(Platform.Version);
  const perms =
    api >= 31
      ? [
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
        ]
      : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
  const result = await PermissionsAndroid.requestMultiple(perms);
  return perms.every(p => result[p] === PermissionsAndroid.RESULTS.GRANTED);
}

export const ScaleScreen: React.FC = () => {
  const [state, setState] = useState<ConnectionState>("idle");
  const [bleToken, setBleToken] = useState("");
  const [scaleMac, setScaleMac] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [liveWeight, setLiveWeight] = useState<number | null>(null);
  const [stable, setStable] = useState(false);
  const [bodyData, setBodyData] = useState<S400BodyComposition | null>(null);
  const [bleSupported, setBleSupported] = useState(true);

  const managerRef = useRef<BleManager | null>(null);
  const connRef = useRef<S400Connection | null>(null);
  const unsubRef = useRef<(() => void) | null>(null);
  const { heightCm, weightKg, ageYears, gender } = useSettingsStore();

  useEffect(() => {
    SecureStore.getItemAsync(TOKEN_KEY)
      .then(saved => { if (saved) setBleToken(saved); })
      .catch(() => {});
    SecureStore.getItemAsync(MAC_KEY)
      .then(saved => { if (saved) setScaleMac(saved); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    return () => {
      unsubRef.current?.();
      if (connRef.current) disconnect(connRef.current);
    };
  }, []);

  useEffect(() => {
    managerRef.current = new BleManager();
    managerRef.current.state().then(s => {
      setBleSupported(s === BluetoothState.PoweredOn);
    });

    return () => {
      if (connRef.current) disconnect(connRef.current);
      managerRef.current?.destroy();
    };
  }, []);

  const handleConnect = async () => {
    const cleanToken = bleToken.replace(/[\s:-]/g, "").toLowerCase();
    if (!/^[0-9a-f]{24,64}$/.test(cleanToken) || cleanToken.length % 2 !== 0) {
      Alert.alert(
        "Token inválido",
        "El token debe ser texto hexadecimal (solo 0-9 y a-f), normalmente de 24 caracteres."
      );
      return;
    }
    const permsOk = await ensureBlePermissions();
    if (!permsOk) {
      setError(
        "Faltan permisos. Ve a Ajustes → Apps → esta app → Permisos y permite " +
        "'Dispositivos cercanos' (y Ubicación). Luego vuelve a intentar."
      );
      return;
    }
    SecureStore.setItemAsync(TOKEN_KEY, cleanToken).catch(() => {});
    SecureStore.setItemAsync(MAC_KEY, scaleMac.trim()).catch(() => {});

    setError(null);
    setBodyData(null);
    setLiveWeight(null);

    try {
      // 1. Token BLE ingresado por el usuario
      const tokenInfo = { token: cleanToken };

      // 2. Escanear báscula
      setState("scanning");
      const manager = managerRef.current!;
      const device = await findScale(manager, scaleMac);

      if (!device) {
        setError(
          "No se encontró la báscula por Bluetooth. Súbete a ella para despertarla " +
          "y vuelve a intentar sin bajarte hasta que conecte. Revisa el log (mariquita): " +
          "las líneas [S400] visto: muestran qué dispositivos detecta el teléfono."
        );
        setState("idle");
        return;
      }

      console.log("[Scale] Báscula encontrada:", device.name || device.id);

      // 3. Conectar y autenticar
      setState("connecting");
      const conn = await connectAndAuth(manager, device, tokenInfo.token);
      connRef.current = conn;

      // 4. Escuchar datos en vivo y resultado final
      setState("measuring");
      setLiveWeight(0);
      setStable(false);
      unsubRef.current?.();
      unsubRef.current = subscribeToData(conn, (event: S400Event) => {
        if (event.type === "live") {
          setLiveWeight(event.weightKg);
          setStable(event.stable);
        } else {
          // El parser usa 1.70 m fijo; recalculamos el IMC con tu estatura.
          const hM = heightCm > 0 ? heightCm / 100 : 1.7;
          setLiveWeight(event.weightKg);
          setStable(true);
          setBodyData({ ...event, bmi: event.weightKg / (hM * hM) });
        }
      });

    } catch (err: any) {
      setError(err?.message || "Error conectando a la báscula");
      setState("idle");
    }
  };

  const handleDisconnect = () => {
    unsubRef.current?.();
    unsubRef.current = null;
    if (connRef.current) {
      disconnect(connRef.current);
      connRef.current = null;
    }
    setState("idle");
    setLiveWeight(null);
    setBodyData(null);
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <Text style={styles.title}>⚖️ Báscula Xiaomi S400</Text>
      <Text style={styles.subtitle}>Conexión Bluetooth directa — datos reales de composición corporal</Text>

      {/* Estado de Bluetooth */}
      <View style={[styles.statusBox, { borderColor: bleSupported ? colors.ok : colors.error }]}>
        <Text style={styles.statusText}>
          {bleSupported ? "✅ Bluetooth activado" : "❌ Activa Bluetooth en tu teléfono"}
        </Text>
      </View>

      {/* Formulario de login (solo si no está conectado) */}
      {state === "idle" && (
        <View style={styles.formBox}>
          <Text style={styles.formTitle}>Token Bluetooth de la báscula</Text>
          <Text style={styles.formHint}>
            Pega el token de tu S400 (texto hexadecimal, normalmente 24 caracteres).
            Se obtiene una sola vez con Xiaomi-Cloud-Tokens-Extractor y queda guardado
            cifrado en tu teléfono. La báscula debe estar vinculada en Mi Home.
          </Text>
          <TextInput
            style={styles.input}
            placeholder="a1b2c3d4e5f6a7b8c9d0e1f2"
            placeholderTextColor={colors.textMuted}
            value={bleToken}
            onChangeText={setBleToken}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TextInput
            style={styles.input}
            placeholder="MAC de la báscula (opcional) E8:4A:54:85:C5:5D"
            placeholderTextColor={colors.textMuted}
            value={scaleMac}
            onChangeText={setScaleMac}
            autoCapitalize="characters"
            autoCorrect={false}
          />
          <Pressable style={styles.btnPrimary} onPress={handleConnect}>
            <Text style={styles.btnPrimaryText}>🔍 Buscar y conectar báscula</Text>
          </Pressable>
        </View>
      )}

      {/* Loading states */}
      {(state === "logging_in" || state === "scanning" || state === "connecting") && (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>
            {state === "logging_in" && "Iniciando sesión en Mi Cloud..."}
            {state === "scanning" && "Buscando báscula S400 por Bluetooth..."}
            {state === "connecting" && "Autenticando con la báscula..."}
          </Text>
        </View>
      )}

      {/* Pantalla de medición */}
      {(state === "connected" || state === "measuring") && (
        <View style={styles.measuringBox}>
          <Text style={styles.measuringTitle}>Sube a la báscula</Text>
          {liveWeight !== null && (
            <Text style={styles.weightBig}>{liveWeight.toFixed(1)} kg</Text>
          )}
          {stable && <Text style={styles.stableText}>✅ Medición estable</Text>}

          {/* Datos de composición corporal */}
          {bodyData && (
            <View style={styles.bodyDataGrid}>
              <Text style={styles.bodyDataTitle}>📊 Composición Corporal Completa</Text>
              <View style={styles.bodyDataRow}>
                <MetricCard emoji="⚖️" label="Peso" value={`${bodyData.weightKg.toFixed(1)} kg`} />
                <MetricCard emoji="📊" label="IMC" value={bodyData.bmi.toFixed(1)} />
              </View>
              <View style={styles.bodyDataRow}>
                <MetricCard emoji="🔥" label="% Grasa" value={`${bodyData.fatPct.toFixed(1)}%`} accent />
                <MetricCard emoji="💧" label="% Agua" value={`${bodyData.waterPct.toFixed(1)}%`} />
              </View>
              <View style={styles.bodyDataRow}>
                <MetricCard emoji="💪" label="Músculo" value={`${bodyData.muscleKg.toFixed(1)} kg`} />
                <MetricCard emoji="🦴" label="Hueso" value={`${bodyData.boneKg.toFixed(1)} kg`} />
              </View>
              <View style={styles.bodyDataRow}>
                <MetricCard emoji="🫃" label="Grasa visceral" value={`${bodyData.visceralFat}`} />
                <MetricCard emoji="🥩" label="Proteína" value={`${bodyData.proteinPct.toFixed(1)}%`} />
              </View>
              <View style={styles.bodyDataRow}>
                <MetricCard emoji="🔥" label="BMR" value={`${bodyData.bmrKcal} kcal`} />
                <MetricCard emoji="🎂" label="Edad metab." value={`${bodyData.metabolicAge} años`} />
              </View>
              <View style={styles.bodyDataRow}>
                <MetricCard emoji="⭐" label="Body Score" value={`${bodyData.bodyScore}/100`} accent />
                <MetricCard emoji="🏃" label="Tipo cuerpo" value={bodyData.bodyType} />
              </View>
              <View style={styles.bodyDataRow}>
                <MetricCard emoji="🧈" label="Masa grasa" value={`${bodyData.fatMassKg.toFixed(1)} kg`} />
                <MetricCard emoji="🏋️" label="Masa magra" value={`${bodyData.leanMassKg.toFixed(1)} kg`} />
              </View>
              <View style={styles.bodyDataRow}>
                <MetricCard emoji="⚡" label="Impedancia" value={`${bodyData.impedanceOhm} Ω`} />
                <MetricCard emoji="⚡" label="Imp. 250kHz" value={`${bodyData.impedanceOhm250} Ω`} />
              </View>
            </View>
          )}

          <Pressable style={styles.btnSecondary} onPress={handleDisconnect}>
            <Text style={styles.btnSecondaryText}>Desconectar</Text>
          </Pressable>
        </View>
      )}

      {/* Error */}
      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>⚠️ {error}</Text>
        </View>
      )}

      {/* Info */}
      <View style={styles.infoBox}>
        <Text style={styles.infoTitle}>📋 Información</Text>
        <Text style={styles.infoText}>
          La S400 mide: peso, % grasa, % agua, masa muscular, masa ósea,
          grasa visceral, proteína, BMR, edad metabólica, body score, body type
          y masa magra. Todos son datos reales medidos por la báscula, no estimaciones.
        </Text>
        <Text style={styles.infoText}>
          La báscula debe estar vinculada en Mi Home con la misma cuenta.
          El Bluetooth del teléfono debe estar activado.
        </Text>
      </View>
    </ScrollView>
  );
};

const MetricCard: React.FC<{ emoji: string; label: string; value: string; accent?: boolean }> = ({
  emoji, label, value, accent
}) => (
  <View style={[styles.metricCard, accent && { borderColor: colors.accent }]}>
    <Text style={styles.metricEmoji}>{emoji}</Text>
    <Text style={[styles.metricValue, accent && { color: colors.accent }]}>{value}</Text>
    <Text style={styles.metricLabel}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  title: { color: colors.bright, fontSize: 28, fontWeight: "900", marginBottom: 4 },
  subtitle: { color: colors.textMuted, fontSize: 13, marginBottom: spacing.lg, lineHeight: 18 },
  statusBox: {
    backgroundColor: colors.bgCard, borderRadius: radius.md, padding: spacing.md,
    borderWidth: 1, marginBottom: spacing.lg
  },
  statusText: { color: colors.bright, fontSize: 14, fontWeight: "700" },
  formBox: {
    backgroundColor: colors.bgCard, borderRadius: radius.lg, padding: spacing.lg,
    borderWidth: 1, borderColor: colors.dim, marginBottom: spacing.lg
  },
  formTitle: { color: colors.bright, fontSize: 16, fontWeight: "800", marginBottom: spacing.sm },
  formHint: { color: colors.textMuted, fontSize: 12, marginBottom: spacing.md, lineHeight: 16 },
  input: {
    backgroundColor: colors.bg, borderRadius: radius.sm, paddingVertical: 12,
    paddingHorizontal: spacing.md, color: colors.bright, fontSize: 15,
    borderWidth: 1, borderColor: colors.dim, marginBottom: spacing.sm
  },
  btnPrimary: {
    backgroundColor: colors.accent, paddingVertical: spacing.md, borderRadius: radius.md,
    alignItems: "center", marginTop: spacing.sm
  },
  btnPrimaryText: { color: colors.bg, fontWeight: "800", fontSize: 15 },
  center: { alignItems: "center", padding: spacing.xl },
  loadingText: { color: colors.textMuted, fontSize: 14, marginTop: spacing.md, textAlign: "center" },
  measuringBox: {
    backgroundColor: colors.bgCard, borderRadius: radius.lg, padding: spacing.xl,
    borderWidth: 1, borderColor: colors.accent, alignItems: "center", marginBottom: spacing.lg
  },
  measuringTitle: { color: colors.bright, fontSize: 18, fontWeight: "800", marginBottom: spacing.lg },
  weightBig: { color: colors.accent, fontSize: 56, fontWeight: "900" },
  stableText: { color: colors.ok, fontSize: 16, fontWeight: "700", marginTop: spacing.sm },
  bodyDataGrid: { width: "100%", marginTop: spacing.xl },
  bodyDataTitle: { color: colors.bright, fontSize: 16, fontWeight: "800", marginBottom: spacing.md, textAlign: "center" },
  bodyDataRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.sm },
  metricCard: {
    flex: 1, backgroundColor: colors.bg, borderRadius: radius.md, padding: spacing.md,
    alignItems: "center", borderWidth: 1, borderColor: colors.dim
  },
  metricEmoji: { fontSize: 22, marginBottom: 4 },
  metricValue: { color: colors.bright, fontSize: 18, fontWeight: "900" },
  metricLabel: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  btnSecondary: {
    backgroundColor: "rgba(255,255,255,0.06)", paddingVertical: spacing.md, borderRadius: radius.md,
    alignItems: "center", marginTop: spacing.lg, width: "100%"
  },
  btnSecondaryText: { color: colors.bright, fontWeight: "700", fontSize: 14 },
  errorBox: {
    backgroundColor: "rgba(239,68,68,0.12)", borderRadius: radius.md, padding: spacing.md,
    borderWidth: 1, borderColor: colors.error, marginBottom: spacing.lg
  },
  errorText: { color: colors.error, fontSize: 13, lineHeight: 18 },
  infoBox: {
    backgroundColor: colors.bgCard, borderRadius: radius.md, padding: spacing.md,
    borderWidth: 1, borderColor: colors.dim
  },
  infoTitle: { color: colors.bright, fontSize: 13, fontWeight: "800", marginBottom: 6 },
  infoText: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginBottom: 6 }
});
