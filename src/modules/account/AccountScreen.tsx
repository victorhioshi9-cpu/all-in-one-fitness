/**
 * AccountScreen.tsx - Cuenta y respaldo en la nube.
 * Inicio de sesión con correo o Google; al entrar, vincula tus datos a la cuenta y,
 * si es una reinstalación u otro teléfono, restaura todo lo guardado.
 * Se usa como pantalla del menú "Más" y como modal desde el registro (onClose/onDone).
 */
import React, { useCallback, useEffect, useState } from "react";
import {
  View, Text, TextInput, ScrollView, StyleSheet, Pressable, Alert, ActivityIndicator,
  KeyboardAvoidingView, Platform
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, spacing, radius } from "@/theme/colors";
import { Card, SectionHeader, PrimaryButton, FadeIn } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { SUPABASE_CONFIGURED } from "@/modules/cloud/supabaseClient";
import { getCachedDeviceId } from "@/modules/cloud/deviceIdentity";
import {
  getAccount, getLinkInfo, isLinked, signInWithEmail, signUpWithEmail, signInWithGoogle,
  signOutAccount, setOnSignedIn, peekAccountDataId, linkAndRestore, backupNow,
  type AccountInfo, type LinkResult
} from "@/modules/cloud/accountService";

export const AccountScreen: React.FC<{ onClose?: () => void; onDone?: () => void }> = ({ onClose, onDone }) => {
  const insets = useSafeAreaInsets();
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [linked, setLinked] = useState(false);
  const [linkedAt, setLinkedAt] = useState<number | null>(null);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [acc, lk, link] = await Promise.all([getAccount(), isLinked(), getLinkInfo()]);
      setAccount(acc);
      setLinked(lk);
      setLinkedAt(link?.linkedAt ?? null);
    } catch (e) { console.warn("[account] refresh", e); }
  }, []);

  const summarize = (r: LinkResult): string => {
    if (!r.adopted) return "Tu cuenta quedó vinculada. Desde ahora tus datos se respaldan solos.";
    const p = r.restore?.perTable ?? {};
    const n = (t: string) => p[t]?.inserted ?? 0;
    return `Datos restaurados ✓\n• ${n("workouts")} entrenos y ${n("sets")} series\n• ${n("nutrition_logs")} comidas, ${n("hydration_logs")} registros de agua\n• ${n("body_metrics")} registros de peso/medidas${r.state?.restored ? "\n• Tu perfil, plan y ajustes" : ""}`;
  };

  const runLink = useCallback(async () => {
    setBusy(true); setError(null); setProgress("Comprobando tu cuenta…");
    try {
      const existing = await peekAccountDataId();
      if (existing && existing !== getCachedDeviceId()) {
        const ok = await new Promise<boolean>((resolve) =>
          Alert.alert(
            "Tu cuenta ya tiene datos",
            "Encontramos datos guardados en tu cuenta. ¿Restaurarlos en este dispositivo?\n\nTus ajustes locales se reemplazarán por los de la cuenta; lo que ya tengas aquí se conserva y se sube.",
            [
              { text: "Ahora no", style: "cancel", onPress: () => resolve(false) },
              { text: "Restaurar", onPress: () => resolve(true) }
            ],
            { cancelable: false }
          )
        );
        if (!ok) { setInfo("Sesión iniciada, pero sin vincular. Toca «Terminar vinculación» cuando quieras restaurar."); return; }
      }
      const result = await linkAndRestore((m) => setProgress(m));
      setInfo(summarize(result));
      Alert.alert(result.adopted ? "Restauración completa" : "Cuenta vinculada", summarize(result), [
        { text: "OK", onPress: () => onDone?.() }
      ]);
    } catch (e: any) {
      setError(String(e?.message ?? e));
    } finally {
      setProgress(null); setBusy(false); void refresh();
    }
  }, [onDone, refresh]);

  // Si el inicio de sesión con Google vuelve del navegador, continúa el flujo.
  useEffect(() => {
    void refresh();
    setOnSignedIn(() => { void refresh().then(runLink); });
    return () => setOnSignedIn(null);
  }, [refresh, runLink]);

  const submit = async () => {
    if (!email.includes("@") || password.length < 6) {
      setError("Escribe un correo válido y una contraseña de al menos 6 caracteres.");
      return;
    }
    setBusy(true); setError(null); setInfo(null);
    try {
      if (mode === "register") {
        const { needsConfirmation } = await signUpWithEmail(email, password);
        if (needsConfirmation) {
          setInfo("Cuenta creada. Te enviamos un correo: confírmalo y luego toca «Entrar».");
          setMode("login");
          return;
        }
      } else {
        await signInWithEmail(email, password);
      }
      await refresh();
      setBusy(false);
      await runLink();
    } catch (e: any) {
      setError(String(e?.message ?? e));
    } finally { setBusy(false); }
  };

  const google = async () => {
    setBusy(true); setError(null); setInfo(null);
    try { await signInWithGoogle(); }
    catch (e: any) { setError(String(e?.message ?? e)); }
    finally { setBusy(false); }
  };

  const logout = () =>
    Alert.alert("Cerrar sesión", "Tus datos siguen en este teléfono y en la nube. Podrás volver a entrar cuando quieras.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Cerrar sesión", style: "destructive", onPress: async () => { await signOutAccount(); setInfo(null); await refresh(); } }
    ]);

  const backup = async () => {
    setBusy(true); setError(null);
    try { await backupNow(); setInfo("Respaldo guardado ✓"); }
    catch (e: any) { setError(String(e?.message ?? e)); }
    finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingTop: onClose ? insets.top + spacing.md : spacing.lg, paddingBottom: insets.bottom + 40 }}
        keyboardShouldPersistTaps="handled"
      >
        {onClose && (
          <Pressable onPress={onClose} hitSlop={10} style={{ alignSelf: "flex-start", marginBottom: spacing.md }}>
            <Text style={{ color: colors.accent, fontSize: 15, fontFamily: "Inter-Bold" }}>← Volver</Text>
          </Pressable>
        )}
        <FadeIn>
          <Text style={s.title}>Cuenta y respaldo</Text>
          <Text style={s.sub}>
            Inicia sesión para guardar tus datos en la nube. Si reinstalas la app o cambias de teléfono, entras con tu cuenta y recuperas
            entrenos, comidas, medidas, perfil y plan.
          </Text>
        </FadeIn>

        {!SUPABASE_CONFIGURED && (
          <Card style={{ marginTop: spacing.lg }}>
            <Text style={s.warn}>
              Esta compilación no tiene la nube configurada (faltan EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY). Mira supabase/README.md.
            </Text>
          </Card>
        )}

        {SUPABASE_CONFIGURED && account && (
          <>
            <SectionHeader title="Tu cuenta" />
            <Card elevated>
              <View style={s.row}>
                <Icon name={linked ? "cloud-done-outline" : "cloud-offline-outline"} size={26} color={linked ? colors.ok : colors.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={s.email}>{account.email ?? "Cuenta"}</Text>
                  <Text style={s.status}>
                    {linked
                      ? `Respaldo activo${linkedAt ? ` · vinculada ${new Date(linkedAt).toLocaleDateString("es-PE")}` : ""}`
                      : "Sesión iniciada, falta vincular tus datos"}
                  </Text>
                </View>
              </View>
              <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
                {!linked && <PrimaryButton label="Terminar vinculación" icon="link-outline" onPress={runLink} />}
                {linked && <PrimaryButton label="Respaldar ahora" icon="cloud-upload-outline" onPress={backup} />}
                <PrimaryButton label="Cerrar sesión" variant="ghost" onPress={logout} />
              </View>
            </Card>
          </>
        )}

        {SUPABASE_CONFIGURED && !account && (
          <>
            <SectionHeader title={mode === "login" ? "Entrar" : "Crear cuenta"} />
            <Card elevated>
              <Pressable style={s.google} onPress={google} disabled={busy}>
                <Icon name="logo-google" size={18} color={colors.bg} />
                <Text style={s.googleText}>Continuar con Google</Text>
              </Pressable>
              <Text style={s.or}>— o con tu correo —</Text>
              <TextInput
                style={s.input} value={email} onChangeText={setEmail} placeholder="correo@ejemplo.com"
                placeholderTextColor={colors.textDim} keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
              />
              <TextInput
                style={s.input} value={password} onChangeText={setPassword} placeholder="Contraseña (mín. 6)"
                placeholderTextColor={colors.textDim} secureTextEntry autoCapitalize="none" onSubmitEditing={submit}
              />
              <PrimaryButton label={mode === "login" ? "Entrar" : "Crear cuenta"} icon="log-in-outline" onPress={submit} />
              <Pressable onPress={() => { setMode(mode === "login" ? "register" : "login"); setError(null); }} style={{ marginTop: spacing.md, alignSelf: "center" }}>
                <Text style={s.switch}>{mode === "login" ? "¿No tienes cuenta? Crear una" : "¿Ya tienes cuenta? Entrar"}</Text>
              </Pressable>
            </Card>
          </>
        )}

        {busy && (
          <View style={s.busy}>
            <ActivityIndicator color={colors.accent} />
            <Text style={s.busyText}>{progress ?? "Un momento…"}</Text>
          </View>
        )}
        {error && <Text style={s.error}>{error}</Text>}
        {info && <Text style={s.info}>{info}</Text>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const s = StyleSheet.create({
  title: { color: colors.bright, fontSize: 30, fontFamily: "Inter-ExtraBold", letterSpacing: -0.5 },
  sub: { color: colors.textMuted, fontSize: 14, marginTop: 6, lineHeight: 20 },
  warn: { color: colors.accent, fontSize: 13, lineHeight: 19 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  email: { color: colors.bright, fontSize: 16, fontFamily: "Inter-Bold" },
  status: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  google: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm,
    backgroundColor: colors.bright, borderRadius: radius.lg, paddingVertical: 13
  },
  googleText: { color: colors.bg, fontSize: 15, fontFamily: "Inter-Bold" },
  or: { color: colors.textDim, textAlign: "center", marginVertical: spacing.md, fontSize: 12 },
  input: {
    backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg,
    color: colors.bright, paddingHorizontal: spacing.md, paddingVertical: 12, fontSize: 15, marginBottom: spacing.sm
  },
  switch: { color: colors.accent, fontSize: 13, fontFamily: "Inter-SemiBold" },
  busy: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.lg },
  busyText: { color: colors.textMuted, fontSize: 13 },
  error: { color: colors.error, fontSize: 13, marginTop: spacing.md, lineHeight: 19 },
  info: { color: colors.ok, fontSize: 13, marginTop: spacing.md, lineHeight: 19 }
});
