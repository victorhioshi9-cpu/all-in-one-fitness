/**
 * audioCoach.ts  (v0.4.1)
 * ----------------------------------------------------------------------------
 * Voz del coach en español.
 *
 * ANTES: era un wrapper de NativeModules.AudioCoach, un módulo Kotlin que nunca
 * llegó a existir en el repo (el README lo menciona pero no está en android-native/),
 * así que speak()/beep() devolvían false en silencio y ni el HIIT hablaba.
 * AHORA: usa expo-speech (TTS del sistema). Misma interfaz pública, así el HIIT y
 * el coach de la cámara funcionan sin tocar nada más.
 *
 *  - speak(text, urgent): urgent=true corta lo que esté sonando y habla ya.
 *  - beep(): expo-speech no genera tonos; se usa una vibración corta como aviso.
 */
import { Platform, Vibration } from "react-native";
import * as Speech from "expo-speech";
import AsyncStorage from "@react-native-async-storage/async-storage";

const PREF_KEY = "aio_voice_coach";

let enabled = true;
let pitch = 1.0;
let rate = 1.05;
let language = "es-ES";
let loaded = false;

async function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  try {
    const v = await AsyncStorage.getItem(PREF_KEY);
    if (v !== null) enabled = v === "1";
  } catch { /* se queda el valor por defecto */ }
}

export const audioCoach = {
  /** Habla el texto. Con urgent=true interrumpe lo anterior. */
  async speak(text: string, urgent = false): Promise<boolean> {
    await ensureLoaded();
    if (!enabled || !text) return false;
    try {
      if (urgent) Speech.stop();
      Speech.speak(text, { language, pitch, rate });
      return true;
    } catch (err) {
      console.warn("[audioCoach] speak failed:", err);
      return false;
    }
  },

  /** Aviso corto (vibración; expo-speech no emite tonos). */
  async beep(_freqHz = 880, durationMs = 100): Promise<boolean> {
    await ensureLoaded();
    if (!enabled) return false;
    try {
      if (Platform.OS === "android") Vibration.vibrate(Math.min(durationMs, 400));
      return true;
    } catch {
      return false;
    }
  },

  isEnabled(): boolean { return enabled; },

  /** Activa/desactiva y recuerda la preferencia. */
  setEnabled(value: boolean) {
    enabled = value;
    loaded = true;
    if (!value) { try { Speech.stop(); } catch { /* noop */ } }
    AsyncStorage.setItem(PREF_KEY, value ? "1" : "0").catch(() => {});
  },

  async loadPreference(): Promise<boolean> {
    await ensureLoaded();
    return enabled;
  },

  async setVoicePitch(p: number) { pitch = Math.max(0.5, Math.min(2, p)); },
  setLanguage(lang: string) { language = lang; },

  async stop() {
    try { Speech.stop(); } catch { /* noop */ }
  }
};
