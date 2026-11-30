/**
 * accountService.ts - Cuenta del usuario (correo/contraseña y Google) y vinculación
 * de los datos de la nube a esa cuenta.
 *
 * Modelo (ver supabase/migration_v0.9_cuentas.sql):
 *  - Los datos siguen guardados bajo un `device_id` (id de datos).
 *  - Al iniciar sesión, la RPC `link_account(id_local)` asocia ese id a la cuenta:
 *      · primera vez  -> la cuenta pasa a "poseer" el id de este teléfono;
 *      · otro teléfono / reinstalación -> devuelve el id de la cuenta; este
 *        dispositivo lo ADOPTA, sube lo que tenga local y descarga lo de la nube.
 *
 * Google: se usa el flujo OAuth del navegador con PKCE (sin librerías nativas
 * nuevas). Redirección: aiofitness://auth-callback  (scheme ya definido en app.config.ts).
 */
import { Linking, AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getSupabase, resetSupabaseClient, pingDevicePresence, SUPABASE_CONFIGURED } from "./supabaseClient";
import { getCachedDeviceId, adoptDeviceId } from "./deviceIdentity";
import { requeueAllLocal } from "./syncService";
import { restoreFromCloud, type RestoreResult } from "./restoreService";
import { backupAppState, restoreAppState, type StateRestoreResult } from "./stateBackup";

export const AUTH_REDIRECT = "aiofitness://auth-callback";
const LINK_KEY = "aio_account_link_v1";

export interface AccountInfo { userId: string; email: string | null; provider: string | null }

// --- Estado de vinculación local ------------------------------------------
interface LinkState { userId: string; dataId: string; linkedAt: number }

async function readLink(): Promise<LinkState | null> {
  try {
    const raw = await AsyncStorage.getItem(LINK_KEY);
    return raw ? (JSON.parse(raw) as LinkState) : null;
  } catch { return null; }
}
async function writeLink(s: LinkState | null) {
  if (s) await AsyncStorage.setItem(LINK_KEY, JSON.stringify(s));
  else await AsyncStorage.removeItem(LINK_KEY);
}

export async function getAccount(): Promise<AccountInfo | null> {
  if (!SUPABASE_CONFIGURED) return null;
  const sb = await getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  const u = data.session?.user;
  if (!u) return null;
  return { userId: u.id, email: u.email ?? null, provider: (u.app_metadata as any)?.provider ?? null };
}

/** ¿Hay sesión Y ya se vinculó este dispositivo a la cuenta? (lo usa el sync worker) */
export async function isLinked(): Promise<boolean> {
  const link = await readLink();
  if (!link) return false;
  const acc = await getAccount();
  return !!acc && acc.userId === link.userId;
}

export async function getLinkInfo(): Promise<LinkState | null> {
  return readLink();
}

// --- Correo / contraseña ---------------------------------------------------
export async function signUpWithEmail(email: string, password: string): Promise<{ needsConfirmation: boolean }> {
  const sb = await requireClient();
  const { data, error } = await sb.auth.signUp({ email: email.trim(), password });
  if (error) throw new Error(translateAuthError(error.message));
  return { needsConfirmation: !data.session };
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  const sb = await requireClient();
  const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(translateAuthError(error.message));
}

export async function signOutAccount(): Promise<void> {
  const sb = await getSupabase();
  await sb?.auth.signOut();
  await writeLink(null);
}

// --- Google (OAuth por navegador + PKCE) ----------------------------------
type SignedInHandler = () => void;
let _onSignedIn: SignedInHandler | null = null;
/** La pantalla de cuenta se registra aquí para continuar el flujo cuando vuelve del navegador. */
export function setOnSignedIn(h: SignedInHandler | null) { _onSignedIn = h; }

export async function signInWithGoogle(): Promise<void> {
  const sb = await requireClient();
  const { data, error } = await sb.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: AUTH_REDIRECT, skipBrowserRedirect: true }
  });
  if (error || !data?.url) throw new Error(translateAuthError(error?.message ?? "No se pudo iniciar Google"));
  await Linking.openURL(data.url);
}

/** Extrae un parámetro de la query o del fragmento de una URL. */
export function urlParam(url: string, name: string): string | null {
  const m = new RegExp(`[?&#]${name}=([^&#]*)`).exec(url);
  return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : null;
}

export async function handleAuthRedirect(url: string): Promise<boolean> {
  if (!url || !url.startsWith(AUTH_REDIRECT)) return false;
  const err = urlParam(url, "error_description") ?? urlParam(url, "error");
  if (err) { console.warn("[auth] error en redirección:", err); return true; }
  const code = urlParam(url, "code");
  if (!code) return true;
  const sb = await requireClient();
  const { error } = await sb.auth.exchangeCodeForSession(code);
  if (error) { console.warn("[auth] exchangeCodeForSession falló:", error.message); return true; }
  _onSignedIn?.();
  return true;
}

let _linksInit = false;
/** Registrar una vez al arrancar: escucha el regreso de Google y renueva la sesión según el estado de la app. */
export async function initAuthDeepLinks(): Promise<void> {
  if (_linksInit || !SUPABASE_CONFIGURED) return;
  _linksInit = true;
  Linking.addEventListener("url", ({ url }) => { void handleAuthRedirect(url); });
  const initial = await Linking.getInitialURL();
  if (initial) await handleAuthRedirect(initial);
  const sb = await getSupabase();
  AppState.addEventListener("change", (st) => {
    if (!sb) return;
    if (st === "active") sb.auth.startAutoRefresh(); else sb.auth.stopAutoRefresh();
  });
}

// --- Vincular + restaurar --------------------------------------------------
export interface LinkResult {
  adopted: boolean;               // true = se adoptaron datos existentes de la cuenta
  restore: RestoreResult | null;
  state: StateRestoreResult | null;
}

/** ¿Qué id de datos tiene ya la cuenta? (null = cuenta nueva, aún sin vincular). */
export async function peekAccountDataId(): Promise<string | null> {
  const sb = await requireClient();
  const { data, error } = await sb.from("account_links").select("data_id").maybeSingle();
  if (error) throw new Error(translateAuthError(error.message));
  return (data?.data_id as string | undefined) ?? null;
}

export async function linkAndRestore(onProgress?: (msg: string) => void): Promise<LinkResult> {
  const acc = await getAccount();
  if (!acc) throw new Error("Primero inicia sesión.");
  let sb = await requireClient();

  onProgress?.("Vinculando tu cuenta…");
  const localId = getCachedDeviceId();
  const { data: dataId, error } = await sb.rpc("link_account", { p_device_id: localId });
  if (error) throw new Error(translateAuthError(error.message));
  if (typeof dataId !== "string" || !dataId) throw new Error("La cuenta no devolvió un identificador de datos.");

  let adopted = false;
  let restore: RestoreResult | null = null;
  let state: StateRestoreResult | null = null;

  if (dataId !== localId) {
    adopted = true;
    // Lo que ya haya en este teléfono se vuelve a encolar para que suba bajo el id de la cuenta.
    onProgress?.("Preparando tus datos locales…");
    await requeueAllLocal();
    await adoptDeviceId(dataId);
    resetSupabaseClient();       // x-device-id cambió: hay que recrear el cliente (la sesión persiste)
    sb = await requireClient();
    await pingDevicePresence();
    state = await restoreAppState();
    restore = await restoreFromCloud(onProgress);
  } else {
    // Primera vez: sube todo lo local (incluye datos anteriores a los triggers nuevos).
    onProgress?.("Preparando tu primera copia…");
    await requeueAllLocal();
  }

  onProgress?.("Guardando tus ajustes en la nube…");
  await backupAppState(true).catch((e) => console.warn("[account] respaldo inicial falló:", e));
  await writeLink({ userId: acc.userId, dataId: getCachedDeviceId(), linkedAt: Date.now() });
  return { adopted, restore, state };
}

/** Respaldo manual (botón "Respaldar ahora"). */
export async function backupNow(): Promise<void> {
  await backupAppState(true);
}

// --- Helpers ---------------------------------------------------------------
async function requireClient() {
  const sb = await getSupabase();
  if (!sb) throw new Error("La nube no está configurada en esta compilación (faltan las claves de Supabase).");
  return sb;
}

function translateAuthError(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("invalid login credentials")) return "Correo o contraseña incorrectos.";
  if (m.includes("email not confirmed")) return "Confirma tu correo (revisa tu bandeja) y vuelve a entrar.";
  if (m.includes("user already registered")) return "Ese correo ya tiene cuenta. Usa «Entrar».";
  if (m.includes("password should be at least")) return "La contraseña debe tener al menos 6 caracteres.";
  if (m.includes("rate limit")) return "Demasiados intentos. Espera un momento y reintenta.";
  if (m.includes("network") || m.includes("fetch")) return "Sin conexión. Revisa tu internet.";
  return msg;
}
