/**
 * audioCoach.ts
 * ----------------------------------------------------------------------------
 * Wrapper JS sobre AudioCoachModule.kt.
 * - speak(text): TTS español con ducking automático de música.
 * - beep(): tono corto para conteo.
 * - setEnabled / setVoicePitch: ajustes.
 */
import { NativeModules, Platform } from "react-native";

const AudioCoach = NativeModules.AudioCoach;

/**
 * v0.7: el módulo nativo AudioCoachModule.kt que describe el README NO está en el
 * proyecto, así que `speak` no hacía nada. Si falta, se usa expo-speech (voz del
 * sistema en español). Se carga con require en try/catch: si el paquete no está
 * instalado, la voz queda en silencio en vez de romper la app.
 */
let Speech: any = null;
try { Speech = require("expo-speech"); } catch { Speech = null; }
let language = "es-ES";
let pitch = 1.0;

/** ¿Hay alguna forma de hablar en este build? */
export const isVoiceAvailable = (): boolean => !!AudioCoach || !!Speech;

let enabled = true;

export const audioCoach = {
  /** Habla el texto. baja el volumen de la música durante el speech. */
  async speak(text: string, urgent = false): Promise<boolean> {
    if (!enabled) return false;
    if (Platform.OS === "android" && AudioCoach) {
      try { return await AudioCoach.speak(text, urgent); }
      catch (err) { console.warn("[audioCoach] speak failed:", err); return false; }
    }
    if (Speech) {
      try {
        if (urgent) Speech.stop();
        Speech.speak(text, { language, pitch, rate: 1.05 });
        return true;
      } catch (err) { console.warn("[audioCoach] expo-speech failed:", err); return false; }
    }
    return false;
  },

  /** Beep discreto. */
  async beep(freqHz = 880, durationMs = 100): Promise<boolean> {
    if (!enabled) return false;
    if (Platform.OS !== "android" || !AudioCoach) return false;
    try {
      return await AudioCoach.beep(freqHz, durationMs);
    } catch (err) {
      console.warn("[audioCoach] beep failed:", err);
      return false;
    }
  },

  setEnabled(value: boolean) {
    enabled = value;
    if (Platform.OS === "android" && AudioCoach) {
      AudioCoach.setEnabled(value);
    }
  },

  async setVoicePitch(p: number) {
    pitch = p;
    if (Platform.OS === "android" && AudioCoach) {
      await AudioCoach.setVoicePitch(p);
    }
  },

  setLanguage(lang: string) { language = lang; },

  async stop() {
    if (Platform.OS === "android" && AudioCoach) {
      await AudioCoach.stop();
    } else if (Speech) {
      try { Speech.stop(); } catch { /* ignorar */ }
    }
  }
};
