/**
 * voiceCoach.ts
 * ----------------------------------------------------------------------------
 * Coach de voz para la cámara: dice las repeticiones, avisa de fallas de técnica,
 * "una más", fin de serie y cuenta atrás del descanso, sin pisarse ni repetirse.
 * Prioridad: técnica > conteo. Nada de spam: cada mensaje tiene su propio enfriamiento.
 */
import { audioCoach } from "./audioCoach";

/** Acorta/traduce los mensajes del motor a frases cortas para decir en voz alta. */
export function simplifyForVoice(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("recorre más")) return "No contó. Recorre más.";
  if (m.includes("muy rápido")) return "Más despacio.";
  if (m.includes("brusco")) return "Con control.";
  if (m.includes("irregular")) return "Movimiento limpio.";
  if (m.includes("no se ve")) return "No te veo completo.";
  if (m.includes("rep parcial")) return "Baja un poco más.";
  return msg.replace(/^no contó:\s*/i, "").replace(/[⚠️✅❌]/g, "").trim();
}

class VoiceCoach {
  private lastFaultAt = 0;
  private lastFaultMsg = "";
  private lastCountAt = 0;
  private spokenCount = -1;

  /** Al empezar una serie nueva. */
  resetSet() { this.spokenCount = -1; this.lastFaultMsg = ""; this.lastFaultAt = 0; }

  /** Posición inicial detectada: ya cuenta. */
  ready() { audioCoach.speak("Listo. Empieza.", true); }

  /** Repetición contada. */
  count(n: number, target: number) {
    if (n <= 0 || n === this.spokenCount) return;
    this.spokenCount = n;
    const now = Date.now();
    this.lastCountAt = now;
    // No pisar un aviso de técnica que acaba de sonar
    if (now - this.lastFaultAt < 1500) return;
    if (target > 0 && n >= target) { audioCoach.speak(`${n}. Serie completa. Descansa.`, true); return; }
    if (target > 0 && n === target - 1) { audioCoach.speak(`${n}. Una más.`, true); return; }
    audioCoach.speak(String(n), true);
  }

  /** Falla de técnica o aviso de rep no contada (con enfriamiento). */
  fault(msg: string | null) {
    if (!msg) return;
    const now = Date.now();
    const text = simplifyForVoice(msg);
    const sameAsLast = text === this.lastFaultMsg;
    if (now - this.lastFaultAt < (sameAsLast ? 8000 : 3500)) return;
    this.lastFaultAt = now;
    this.lastFaultMsg = text;
    audioCoach.speak(text, true);
  }

  /** Cuenta atrás del descanso. */
  restTick(secondsLeft: number) {
    if (secondsLeft === 10) audioCoach.speak("Diez segundos.", true);
    else if (secondsLeft === 3) audioCoach.speak("Tres.", true);
  }

  restEnd(nextSet: number) { audioCoach.speak(`A trabajar. Serie ${nextSet}.`, true); }
}

export const voiceCoach = new VoiceCoach();
