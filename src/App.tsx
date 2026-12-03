/**
 * App.tsx (Rediseño v0.4) - Entry point completo con diagnóstico por paso.
 *
 * CAMBIO v0.4: si `onboardingCompleted` es false en el settingsStore,
 * renderiza <OnboardingScreen /> en lugar del RootNavigator. El usuario debe
 * completar el wizard (género, edad, altura, peso, actividad, objetivo) antes
 * de acceder a las tabs principales.
 *
 * Mantiene:
 *   - Loop de startup que distingue pasos críticos vs best-effort.
 *   - ScreenErrorBoundary.
 *   - Deep link handling (addwater/:ml).
 *   - Tema oscuro y SafeAreaProvider.
 */
import React, { useEffect, useState } from "react";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { NavigationContainer, DarkTheme } from "@react-navigation/native";
import { StyleSheet, Linking, Text, ScrollView, Pressable, View } from "react-native";

// debugLogger intercepta console.log/warn/error globalmente para que los logs
// se vean en el DebugLogPanel (botón 🐞 flotante). Importar lo antes posible.
import "@/utils/debugLogger";
import { DebugLogPanel } from "@/utils/DebugLogPanel";

import { RootNavigator } from "@/navigation/RootNavigator";
import { useSettingsStore } from "@/store/settingsStore";
import { OnboardingScreen } from "@/modules/onboarding/OnboardingScreen";
import { WelcomeSplash } from "@/components/WelcomeSplash";
import { openDatabase } from "@/modules/persistence/db";
import { initDeviceIdentity } from "@/modules/cloud/deviceIdentity";
import { getSupabase, pingDevicePresence } from "@/modules/cloud/supabaseClient";
import { startSyncWorker } from "@/modules/sync/syncWorker";
import { initAuthDeepLinks } from "@/modules/cloud/accountService";
import { audioCoach } from "@/modules/audioCoach/audioCoach";
import { widgetBridge } from "@/modules/widget/widgetBridge";
import { colors } from "@/theme/colors";
import { loadAppFonts, applyDefaultFont } from "@/theme/fonts";

import { useAvatarStore } from "@/modules/avatar/avatarStore";
// Pasos cuyo fallo NO debe bloquear el arranque de la UI.
const BEST_EFFORT_STEPS = new Set([
  "supabase",
  "startSyncWorker",
  "authLinks",
  "audioCoach",
  "widgetBridge"
]);

class ScreenErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null; key: number }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null, key: 0 };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error("[ScreenErrorBoundary] error capturado:", error);
  }

  render() {
    if (this.state.error) {
      return (
        <ScrollView key={this.state.key} style={styles.errorBox}>
          <Text style={styles.errorTitle}>Error al iniciar la app:</Text>
          <Text style={styles.errorMsg}>
            [Render] {this.state.error?.message || String(this.state.error)}
          </Text>
          <Text style={styles.errorStack}>
            {this.state.error?.stack?.slice(0, 500) ?? ""}
          </Text>
          <Pressable
            style={styles.retryBtn}
            onPress={() => {
              this.setState({ error: null, key: this.state.key + 1 });
            }}
          >
            <Text style={styles.retryBtnText}>Reintentar</Text>
          </Pressable>
        </ScrollView>
      );
    }
    return this.props.children;
  }
}

function AppInner() {
  const loadSettings = useSettingsStore((s) => s.loadFromStorage);
  const onboardingCompleted = useSettingsStore((s) => s.onboardingCompleted);
  const [startupError, setStartupError] = useState<string | null>(null);
  // Las fuentes deben estar cargadas antes del primer render (en Android el
  // texto ya pintado no se actualiza solo). Si fallan, se sigue con la del sistema.
  const [fontsReady, setFontsReady] = useState(false);
  // Pantalla de bienvenida TITAN WARRIOR: video + animacion mientras termina el arranque.
  const [showWelcome, setShowWelcome] = useState(true);
  const [startupDone, setStartupDone] = useState(false);

  useEffect(() => {
    try { Promise.resolve(useAvatarStore.getState().load?.()).catch(() => {}); }
    catch (e) { console.warn("[avatar] load falló:", e); }
  }, []);

  useEffect(() => {
    loadAppFonts()
      .then((ok) => { if (ok) applyDefaultFont(); })
      .finally(() => setFontsReady(true));
  }, []);

  useEffect(() => {
    (async () => {
      const steps: Array<[string, () => Promise<unknown> | unknown]> = [
        ["loadSettings", () => loadSettings?.()],
        ["openDatabase", () => openDatabase()],
        ["initDeviceIdentity", () => initDeviceIdentity()],
        [
          "supabase",
          async () => {
            await getSupabase();
            await pingDevicePresence();
          },
        ],
        ["authLinks", () => initAuthDeepLinks()],
        ["startSyncWorker", () => startSyncWorker()],
        ["audioCoach", () => audioCoach?.setEnabled?.(true)],
        ["widgetBridge", () => widgetBridge?.updateWidget?.()],
      ];

      for (const [name, fn] of steps) {
        try {
          await fn();
        } catch (err: any) {
          const msg = err?.message || String(err);
          if (BEST_EFFORT_STEPS.has(name)) {
            // No bloqueamos: la app puede seguir sin este paso.
            console.warn(`[App] paso best-effort falló [${name}]: ${msg}`);
            continue;
          }
          // Paso crítico: bloqueamos y mostramos error.
          setStartupError(`[${name}] ${msg}`);
          return;
        }
      }
      setStartupDone(true);
    })();
  }, [loadSettings]);

  useEffect(() => {
    let sub: { remove: () => void } | undefined;
    try {
      sub = Linking.addEventListener("url", (event) => {
        handleDeepLink(event.url).catch(() => {});
      });
      Linking.getInitialURL()
        .then((url) => handleDeepLink(url))
        .catch(() => {});
    } catch (err) {
      console.warn("[App] Linking falló:", err);
    }
    return () => {
      try {
        sub?.remove?.();
      } catch {}
    };
  }, []);

  const navTheme = {
    ...DarkTheme,
    dark: true,
    colors: {
      ...DarkTheme.colors,
      background: colors.bg,
      card: colors.bg,
      text: colors.bright,
      border: colors.dim,
      primary: colors.accent,
    },
  };

  if (startupError) {
    return (
      <ScrollView style={styles.errorBox}>
        <Text style={styles.errorTitle}>Error al iniciar la app:</Text>
        <Text style={styles.errorMsg}>{startupError}</Text>
      </ScrollView>
    );
  }

  if (!fontsReady) {
    return <View style={styles.root} />;
  }

  if (showWelcome) {
    return (
      <GestureHandlerRootView style={styles.root}>
        <StatusBar style="light" />
        <WelcomeSplash ready={startupDone} onDone={() => setShowWelcome(false)} />
      </GestureHandlerRootView>
    );
  }

  // Si el usuario no ha completado el onboarding, mostramos el wizard.
  // El RootNavigator completo (con NavigationContainer) se carga solo después.
  if (!onboardingCompleted) {
    return (
      <ScreenErrorBoundary>
        <GestureHandlerRootView style={styles.root}>
          <SafeAreaProvider>
            <StatusBar style="light" />
            <OnboardingScreen />
            <DebugLogPanel />
          </SafeAreaProvider>
        </GestureHandlerRootView>
      </ScreenErrorBoundary>
    );
  }

  return (
    <ScreenErrorBoundary>
      <GestureHandlerRootView style={styles.root}>
        <SafeAreaProvider>
          <StatusBar style="light" />
          <NavigationContainer theme={navTheme}>
            <RootNavigator />
          </NavigationContainer>
          <DebugLogPanel />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ScreenErrorBoundary>
  );
}

/** Envoltorio global: cualquier error de render se muestra en pantalla (no pantalla en blanco). */
export default function App() {
  return (
    <ScreenErrorBoundary>
      <AppInner />
    </ScreenErrorBoundary>
  );
}

async function handleDeepLink(url: string | null) {
  if (!url) return;
  try {
    if (url.includes("addwater/")) {
      const match = url.match(/addwater\/(\d+)/);
      if (match) {
        const ml = parseInt(match[1], 10);
        const { addWater } = await import("@/modules/nutrition/foodRepo");
        await addWater(ml);
        await widgetBridge?.updateWidget?.();
      }
    }
  } catch (err) {
    console.warn("[App] handleDeepLink falló:", err);
  }
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  errorBox: { flex: 1, padding: 20, paddingTop: 56, backgroundColor: "#111" },
  errorTitle: { color: "#ff5555", fontFamily: "Inter-Bold", fontSize: 18, marginBottom: 10 },
  errorMsg: { color: "#fff", fontSize: 14, marginBottom: 10 },
  errorStack: { color: "#aaa", fontSize: 11, fontFamily: "monospace", marginBottom: 20, lineHeight: 14 },
  retryBtn: { backgroundColor: colors.warning, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 8, alignSelf: "flex-start" },
  retryBtnText: { color: "#000", fontFamily: "Inter-ExtraBold", fontSize: 16 }
});
