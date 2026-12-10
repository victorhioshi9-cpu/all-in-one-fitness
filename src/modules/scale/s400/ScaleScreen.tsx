/**
 * ScaleScreen.tsx - Báscula Xiaomi S400 por Bluetooth (v0.11.3, reescrita).
 * ----------------------------------------------------------------------------
 * ANTES: intentaba CONECTARSE por GATT y hacer un "handshake" (escribir en la
 * característica 0x0019). La S400 no funciona así: la báscula rechaza esas escrituras
 * ("Characteristic … write failed").
 * AHORA: escucha pasiva de los anuncios cifrados de la báscula (MiBeacon) y los
 * descifra con la clave BLE KEY de 32 caracteres. No hace falta emparejar ni conectar.
 *
 * La báscula transmite SOLO peso, pulso e impedancia. El % de grasa, agua, músculo y
 * hueso se ESTIMAN aquí con fórmulas abiertas (ver bodyEstimate.ts); no coinciden
 * necesariamente con las de Mi Home.
 */
import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  View, Text, StyleSheet, Pressable, TextInput, ScrollView, ActivityIndicator, Alert, PermissionsAndroid, Platform, Share
} from "react-native";
import { BleManager, State as BluetoothState } from "react-native-ble-plx";
import * as SecureStore from "expo-secure-store";
import { colors, spacing, radius } from "@/theme/colors";
import { useSettingsStore } from "@/store/settingsStore";
import { saveMeasurements } from "@/modules/measurements/measurementsRepo";
import { parseBindKey, normalizeMac, type ScaleReading, type ScaleEvent } from "./miBeacon";
import { startS400Listener, type ListenerHandle } from "./s400Listener";
import { estimateBody } from "./bodyEstimate";

type Phase = "idle" | "listening" | "done";

const KEY_STORE = "s400_bind_key";
const MAC_STORE = "s400_mac";

/** Pide en tiempo de ejecución los permisos Bluetooth que exige Android. */
async function ensureBlePermissions(): Promise<boolean> {
  if (Platform.OS !== "android") return true;
  const api = Number(Platform.Version);
  const perms = api >= 31
    ? [PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN, PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT, PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION]
    : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
  const result = await PermissionsAndroid.requestMultiple(perms);
  return perms.every((p) => result[p] === PermissionsAndroid.RESULTS.GRANTED);
}

export const ScaleScreen: React.FC = () => {
  const [phase, setPhase] = useState<Phase>("idle");
  const [keyText, setKeyText] = useState("");
  const [macText, setMacText] = useState("");
  const [keyError, setKeyError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState<ScaleReading | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [saved, setSaved] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [stats, setStats] = useState({ xiaomi: 0, scale: 0, authFailed: 0, lastType: "" });

  const managerRef = useRef<BleManager | null>(null);
  const handleRef = useRef<ListenerHandle | null>(null);
  const counters = useRef({ xiaomi: 0, scale: 0, authFailed: 0, lastType: "" });
  // Diagnóstico: tipos de dispositivo vistos y paquetes cifrados de 24 bytes (inocuos sin la clave)
  const diag = useRef<{ types: Record<string, number>; frames: { id: string; hex: string }[] }>({ types: {}, frames: [] });
  const finishTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { heightCm, ageYears, gender } = useSettingsStore();

  useEffect(() => {
    SecureStore.getItemAsync(KEY_STORE).then((v) => { if (v) setKeyText(v); }).catch(() => {});
    SecureStore.getItemAsync(MAC_STORE).then((v) => { if (v) setMacText(v); }).catch(() => {});
    managerRef.current = new BleManager();
    return () => { handleRef.current?.stop(); if (finishTimer.current) clearTimeout(finishTimer.current); managerRef.current?.destroy(); };
  }, []);

  // Marcador de tiempo + refresco de contadores mientras se escucha (no un render por anuncio)
  useEffect(() => {
    if (phase !== "listening") return;
    const t0 = Date.now();
    const id = setInterval(() => { setElapsed(Math.round((Date.now() - t0) / 1000)); setStats({ ...counters.current }); }, 700);
    return () => clearInterval(id);
  }, [phase]);

  const finish = useCallback(() => {
    handleRef.current?.stop(); handleRef.current = null;
    if (finishTimer.current) { clearTimeout(finishTimer.current); finishTimer.current = null; }
    setStats({ ...counters.current });
    setPhase("done");
  }, []);

  const onEvent = useCallback((e: ScaleEvent) => {
    const c = counters.current;
    if (e.type === "seen") {
      c.xiaomi++; c.lastType = "0x" + e.deviceType.toString(16).toUpperCase();
      const d = diag.current;
      d.types[c.lastType] = (d.types[c.lastType] ?? 0) + 1;
      if (e.encrypted && e.length >= 20 && d.frames.length < 24 && !d.frames.some((f) => f.hex === e.hex)) d.frames.push({ id: e.id, hex: e.hex });
      return;
    }
    if (e.type === "authFailed") { c.authFailed = e.failures; return; }
    if (e.type === "found") { setMacText(e.mac); SecureStore.setItemAsync(MAC_STORE, e.mac).catch(() => {}); return; }
    if (e.type === "packet") {
      c.scale++;
      setReading(e.reading);
      if (e.complete) {
        // Con peso + impedancia ya se puede estimar; se espera 4 s al 2.º paquete (impedancia alta) y se termina.
        if (e.reading.impedanceHigh !== null) finish();
        else if (!finishTimer.current) finishTimer.current = setTimeout(finish, 4000);
      }
    }
  }, [finish]);

  const start = async () => {
    setError(null); setKeyError(null); setSaved(false); setReading(null);
    counters.current = { xiaomi: 0, scale: 0, authFailed: 0, lastType: "" }; setStats(counters.current); setElapsed(0);
    diag.current = { types: {}, frames: [] };
    const check = parseBindKey(keyText);
    if (!check.ok) { setKeyError(check.message); if (check.reason === "token24") setShowHelp(true); return; }
    if (macText.trim() && !normalizeMac(macText)) { setKeyError("La MAC no es válida. Debe verse así: E8:4A:54:85:C5:5D (o déjala vacía)."); return; }
    if (!(await ensureBlePermissions())) {
      setError("Faltan permisos. Ve a Ajustes → Apps → esta app → Permisos y permite «Dispositivos cercanos» (y Ubicación).");
      return;
    }
    const mgr = managerRef.current;
    if (!mgr) return;
    if ((await mgr.state()) !== BluetoothState.PoweredOn) { setError("El Bluetooth está apagado. Actívalo e inténtalo de nuevo."); return; }

    SecureStore.setItemAsync(KEY_STORE, keyText.trim()).catch(() => {});
    setPhase("listening");
    handleRef.current = startS400Listener(
      mgr, { key: check.key, mac: normalizeMac(macText) }, onEvent,
      (msg) => { setError(msg); setPhase("idle"); },
      () => { setError("No recibí ninguna medición en 2 minutos. Súbete a la báscula (se activa al pisarla) y vuelve a intentarlo."); setPhase("idle"); }
    );
  };

  const stopListening = () => { handleRef.current?.stop(); handleRef.current = null; setPhase(reading?.weightKg ? "done" : "idle"); };
  /** Comparte los paquetes cifrados vistos (sin la clave) para poder verificar el formato con datos reales. */
  const shareDiagnostic = async () => {
    const d = diag.current, c = counters.current;
    const text = [
      "Diagnóstico báscula S400 (app v0.11.3)",
      `Clave: ${keyText.trim().length} caracteres (no se comparte)`,
      `MAC configurada: ${macText || "(vacía)"}`,
      `Anuncios Xiaomi vistos: ${c.xiaomi} · descifrados de tu báscula: ${c.scale} · fallos de clave: ${c.authFailed}`,
      `Tipos de dispositivo vistos: ${Object.entries(d.types).map(([k, v]) => `${k}×${v}`).join(", ") || "ninguno"}`,
      "Paquetes cifrados (MAC + hex):",
      ...d.frames.map((f) => `${f.id} ${f.hex}`)
    ].join("\n");
    try { await Share.share({ message: text }); } catch { /* cancelado */ }
  };
  const again = () => { setReading(null); setSaved(false); setPhase("idle"); };

  const est = useMemo(() => {
    if (!reading?.weightKg) return null;
    return estimateBody({
      weightKg: reading.weightKg, impedanceOhm: reading.impedanceLow, heightCm: heightCm ?? null, ageYears: ageYears ?? null,
      sex: gender === "male" ? "male" : gender === "female" ? "female" : null
    });
  }, [reading, heightCm, ageYears, gender]);

  const save = async () => {
    if (!reading?.weightKg) return;
    try {
      await saveMeasurements({ weight_kg: reading.weightKg }, {
        bodyFatPct: est?.fatPct ?? null, source: "scale_s400",
        notes: "Báscula S400 · % de grasa estimado con fórmula abierta (impedancia 50 kHz)"
      });
      setSaved(true);
    } catch (e: any) { Alert.alert("No se pudo guardar", String(e?.message ?? e)); }
  };

  const noFrames = phase === "listening" && elapsed >= 20 && stats.xiaomi === 0;
  const badKey = stats.authFailed >= 2 && stats.scale === 0;

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Báscula S400</Text>
      <Text style={styles.subtitle}>
        Escucha los pesajes de tu báscula por Bluetooth. No hace falta emparejar ni conectar: basta con subirte.
      </Text>

      {error && <View style={styles.errorBox}><Text style={styles.errorText}>⚠️ {error}</Text></View>}

      {phase === "idle" && (
        <View style={styles.formBox}>
          <Text style={styles.formTitle}>🔑 Clave BLE KEY de la báscula</Text>
          <Text style={styles.formHint}>
            Son 32 caracteres (números y letras A–F). Se obtiene una vez con Xiaomi-Cloud-Tokens-Extractor y queda guardada cifrada en tu teléfono.
            No es el «token» de 24 caracteres.
          </Text>
          <TextInput
            style={[styles.input, keyError ? { borderColor: colors.error } : null]}
            value={keyText} onChangeText={(t) => { setKeyText(t); setKeyError(null); }}
            placeholder="BLE KEY (32 caracteres)" placeholderTextColor={colors.textDim}
            autoCapitalize="none" autoCorrect={false} secureTextEntry={false} maxLength={48}
          />
          {keyError && <Text style={styles.keyError}>{keyError}</Text>}
          <TextInput
            style={styles.input} value={macText} onChangeText={setMacText}
            placeholder="MAC de la báscula (opcional) E8:4A:54:85:C5:5D" placeholderTextColor={colors.textDim}
            autoCapitalize="characters" autoCorrect={false}
          />
          <Pressable style={styles.btnPrimary} onPress={start}>
            <Text style={styles.btnPrimaryText}>🎧 Escuchar báscula</Text>
          </Pressable>
          {stats.xiaomi > 0 && (
            <Pressable onPress={shareDiagnostic} style={{ marginTop: spacing.md }}><Text style={styles.link}>Compartir diagnóstico del último intento</Text></Pressable>
          )}
          <Pressable onPress={() => setShowHelp((s) => !s)} style={{ marginTop: spacing.md }}>
            <Text style={styles.link}>{showHelp ? "Ocultar ayuda ▴" : "¿Cómo obtengo la clave? ▾"}</Text>
          </Pressable>
          {showHelp && (
            <View style={styles.helpBox}>
              <Text style={styles.infoText}>1. Vincula la báscula en la app Mi Home / Xiaomi Home.</Text>
              <Text style={styles.infoText}>2. En un ordenador, ejecuta Xiaomi-Cloud-Tokens-Extractor e inicia sesión con tu cuenta Xiaomi.</Text>
              <Text style={styles.infoText}>
                3. Busca tu báscula en la lista (puede aparecer como xiaomi.scales.ms110 o yunmai.scales.ms103/ms104/ms107) y copia el valor «BLE KEY». No uses «TOKEN».
              </Text>
              <Text style={styles.infoText}>Si vuelves a vincular la báscula en Mi Home, la clave cambia y hay que copiarla de nuevo.</Text>
            </View>
          )}
        </View>
      )}

      {phase === "listening" && (
        <View style={styles.measuringBox}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.measuringTitle}>Escuchando tu báscula…</Text>
          <Text style={styles.loadingText}>
            Súbete descalzo, con los pies secos, y quédate quieto hasta que la pantalla de la báscula termine.
          </Text>
          {reading?.weightKg != null && <Text style={styles.weightBig}>{reading.weightKg.toFixed(1)} kg</Text>}
          <Text style={styles.detail}>
            {elapsed}s · anuncios Xiaomi vistos: {stats.xiaomi} · de tu báscula: {stats.scale}
          </Text>
          {noFrames && (
            <Text style={styles.warn}>No veo ningún anuncio Xiaomi. Acércate a la báscula, pisala para activarla y revisa que el Bluetooth y la ubicación estén activos.</Text>
          )}
          {badKey && (
            <Text style={styles.warn}>
              Veo tu báscula pero la clave no coincide. Revisa que sea el BLE KEY (32 caracteres) de ESTA báscula y que no la hayas vuelto a vincular en Mi Home.
            </Text>
          )}
          <Pressable style={styles.btnSecondary} onPress={stopListening}><Text style={styles.btnSecondaryText}>Detener</Text></Pressable>
          <Pressable onPress={shareDiagnostic} style={{ marginTop: spacing.md }}><Text style={styles.link}>Compartir diagnóstico (para soporte)</Text></Pressable>
        </View>
      )}

      {phase === "done" && reading?.weightKg != null && (
        <View style={styles.measuringBox}>
          <Text style={styles.measuringTitle}>Medición completada</Text>
          <Text style={styles.weightBig}>{reading.weightKg.toFixed(1)} kg</Text>

          <Text style={styles.section}>MEDIDO POR LA BÁSCULA</Text>
          <View style={styles.row}>
            <Metric emoji="❤️" value={reading.heartRate ? `${reading.heartRate}` : "—"} label="Pulso (lpm)" />
            <Metric emoji="⚡" value={reading.impedanceLow ? `${Math.round(reading.impedanceLow)}` : "—"} label="Impedancia 50 kHz (Ω)" />
            <Metric emoji="⚡" value={reading.impedanceHigh ? `${Math.round(reading.impedanceHigh)}` : "—"} label="Impedancia 250 kHz (Ω)" />
          </View>

          <Text style={styles.section}>ESTIMADO CON FÓRMULA ABIERTA</Text>
          {est && est.fatPct !== null ? (
            <>
              <View style={styles.row}>
                <Metric emoji="🔥" value={`${est.fatPct}%`} label="Grasa" />
                <Metric emoji="💧" value={`${est.waterPct}%`} label="Agua" />
                <Metric emoji="💪" value={`${est.muscleKg} kg`} label="Músculo" />
              </View>
              <View style={styles.row}>
                <Metric emoji="🦴" value={`${est.boneKg} kg`} label="Hueso" />
                <Metric emoji="⚖️" value={`${est.leanKg} kg`} label="Masa magra" />
                <Metric emoji="📏" value={est.bmi !== null ? `${est.bmi}` : "—"} label="IMC" />
              </View>
              {est.bmr !== null && <Text style={styles.detail}>Metabolismo basal estimado: {est.bmr} kcal/día</Text>}
            </>
          ) : (
            <Text style={styles.warn}>
              {est?.warning ?? (est && est.missing.length ? `Para estimar la composición completa tu perfil: ${est.missing.join(", ")}.` : "No hay datos suficientes para estimar la composición.")}
            </Text>
          )}
          <Text style={styles.disclaimer}>
            La báscula solo envía peso, pulso e impedancia. La composición se estima con fórmulas abiertas y puede diferir de la de Mi Home: úsala para ver tu tendencia, no como diagnóstico.
          </Text>

          <Pressable style={[styles.btnPrimary, { width: "100%" }, saved && { opacity: 0.6 }]} onPress={save} disabled={saved}>
            <Text style={styles.btnPrimaryText}>{saved ? "✓ Guardado en tus medidas" : "Guardar en mis medidas"}</Text>
          </Pressable>
          <Pressable style={styles.btnSecondary} onPress={again}><Text style={styles.btnSecondaryText}>Medir de nuevo</Text></Pressable>
        </View>
      )}

      <View style={styles.infoBox}>
        <Text style={styles.infoTitle}>📋 Cómo funciona</Text>
        <Text style={styles.infoText}>
          Cada pesaje la S400 emite paquetes Bluetooth cifrados con peso, pulso e impedancia. La app los escucha y los descifra con tu clave; nunca se conecta a la báscula.
        </Text>
        <Text style={styles.infoText}>
          Si en Mi Home tienes varios perfiles, la báscula identifica a la persona por su peso: revisa que la medición sea la tuya.
        </Text>
      </View>
    </ScrollView>
  );
};

const Metric: React.FC<{ emoji: string; value: string; label: string }> = ({ emoji, value, label }) => (
  <View style={styles.metricCard}>
    <Text style={styles.metricEmoji}>{emoji}</Text>
    <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    <Text style={styles.metricLabel} numberOfLines={2}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  title: { color: colors.bright, fontSize: 28, fontWeight: "900", marginBottom: 4 },
  subtitle: { color: colors.textMuted, fontSize: 13, marginBottom: spacing.lg, lineHeight: 18 },
  formBox: { backgroundColor: colors.bgCard, borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.dim, marginBottom: spacing.lg },
  formTitle: { color: colors.bright, fontSize: 16, fontWeight: "800", marginBottom: spacing.sm },
  formHint: { color: colors.textMuted, fontSize: 12, marginBottom: spacing.md, lineHeight: 16 },
  input: { backgroundColor: colors.bg, borderRadius: radius.sm, paddingVertical: 12, paddingHorizontal: spacing.md, color: colors.bright, fontSize: 15, borderWidth: 1, borderColor: colors.dim, marginBottom: spacing.sm },
  keyError: { color: colors.error, fontSize: 12, marginBottom: spacing.sm, lineHeight: 16 },
  btnPrimary: { backgroundColor: colors.accent, paddingVertical: spacing.md, borderRadius: radius.md, alignItems: "center", marginTop: spacing.sm },
  btnPrimaryText: { color: colors.bg, fontWeight: "800", fontSize: 15 },
  link: { color: colors.accent, fontWeight: "700", fontSize: 13 },
  helpBox: { marginTop: spacing.sm, backgroundColor: colors.bg, borderRadius: radius.md, padding: spacing.md },
  loadingText: { color: colors.textMuted, fontSize: 14, marginTop: spacing.md, textAlign: "center", lineHeight: 20 },
  measuringBox: { backgroundColor: colors.bgCard, borderRadius: radius.lg, padding: spacing.xl, borderWidth: 1, borderColor: colors.accent, alignItems: "center", marginBottom: spacing.lg },
  measuringTitle: { color: colors.bright, fontSize: 18, fontWeight: "800", marginTop: spacing.sm, marginBottom: spacing.sm },
  weightBig: { color: colors.accent, fontSize: 56, fontWeight: "900", marginVertical: spacing.sm },
  section: { color: colors.textMuted, fontSize: 11, fontWeight: "800", letterSpacing: 1.2, marginTop: spacing.lg, marginBottom: spacing.sm, alignSelf: "flex-start" },
  row: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.sm, width: "100%" },
  metricCard: { flex: 1, backgroundColor: colors.bg, borderRadius: radius.md, padding: spacing.md, alignItems: "center", borderWidth: 1, borderColor: colors.dim },
  metricEmoji: { fontSize: 22, marginBottom: 4 },
  metricValue: { color: colors.bright, fontSize: 18, fontWeight: "900" },
  metricLabel: { color: colors.textMuted, fontSize: 10, marginTop: 2, textAlign: "center" },
  detail: { color: colors.textDim, fontSize: 12, marginTop: spacing.sm, textAlign: "center" },
  warn: { color: "#f59e0b", fontSize: 13, marginTop: spacing.md, textAlign: "center", lineHeight: 18 },
  disclaimer: { color: colors.textDim, fontSize: 11, lineHeight: 15, marginTop: spacing.md, marginBottom: spacing.sm, textAlign: "center" },
  btnSecondary: { backgroundColor: "rgba(255,255,255,0.06)", paddingVertical: spacing.md, borderRadius: radius.md, alignItems: "center", marginTop: spacing.md, width: "100%" },
  btnSecondaryText: { color: colors.bright, fontWeight: "700", fontSize: 14 },
  errorBox: { backgroundColor: "rgba(239,68,68,0.12)", borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.error, marginBottom: spacing.lg },
  errorText: { color: colors.error, fontSize: 13, lineHeight: 18 },
  infoBox: { backgroundColor: colors.bgCard, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.dim },
  infoTitle: { color: colors.bright, fontSize: 13, fontWeight: "800", marginBottom: 6 },
  infoText: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginBottom: 6 }
});
