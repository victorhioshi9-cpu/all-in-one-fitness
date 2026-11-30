/**
 * voiceGuide.ts - Guía de comandos de voz que se muestra al usuario.
 * Cada frase de ejemplo se valida automáticamente contra parseCommand (ver tests):
 * la guía nunca promete algo que el intérprete no entienda.
 */
import type { IconName } from "@/components/Icon";
import type { VoiceCommand } from "./voiceCommands";

export interface GuideItem {
  say: string[];                       // frases que funcionan (varias formas de decir lo mismo)
  does: string;                        // qué hace
  expect: VoiceCommand["type"];        // para la validación automática
  ctx?: "tracking" | "rest" | "menu";  // dónde aplica (por defecto: tracking)
}
export interface GuideGroup { title: string; icon: IconName; items: GuideItem[] }

export const VOICE_GUIDE: GuideGroup[] = [
  {
    title: "Empezar y parar", icon: "play-circle-outline",
    items: [
      { say: ["inicia", "inicia el contador", "empieza"], does: "Cuenta 3, 2, 1 para que te coloques y empieza una serie nueva.", expect: "start" },
      { say: ["detente", "pausa", "para", "stop"], does: "Pausa todo al instante: conteo, cámara y descanso.", expect: "pause" },
      { say: ["continúa", "sigue"], does: "Reanuda después de una pausa.", expect: "resume" },
      { say: ["empecemos de nuevo", "reinicia", "otra vez"], does: "Descarta la serie en curso y empieza de cero.", expect: "reset" }
    ]
  },
  {
    title: "Series y descanso", icon: "timer-outline",
    items: [
      { say: ["terminé", "descanso"], does: "Cierra la serie y arranca el descanso.", expect: "finishSet" },
      { say: ["saltar descanso", "siguiente", "inicia"], does: "Termina el descanso y empieza la siguiente serie.", expect: "skipRest", ctx: "rest" },
      { say: ["más tiempo", "treinta segundos más", "un minuto más"], does: "Alarga el descanso.", expect: "addRest", ctx: "rest" },
      { say: ["cuántas llevo"], does: "El coach te dice cuántas repeticiones llevas.", expect: "repeatCount" },
      { say: ["suma una"], does: "Suma una repetición si el contador se quedó corto.", expect: "incr" },
      { say: ["quita una"], does: "Resta una repetición si contó de más.", expect: "decr" }
    ]
  },
  {
    title: "Peso y repeticiones", icon: "barbell-outline",
    items: [
      { say: ["peso 60 kilos", "ochenta y dos coma cinco kilos", "cien kilos"], does: "Pone el peso extra que usas.", expect: "setWeight" },
      { say: ["doce repeticiones", "15 reps"], does: "Pone tu objetivo de repeticiones.", expect: "setReps" }
    ]
  },
  {
    title: "Ejercicios", icon: "body-outline",
    items: [
      { say: ["empieza sentadillas", "quiero hacer press de banca", "vamos a hacer dominadas"], does: "Cambia al ejercicio que nombres.", expect: "selectExercise" },
      { say: ["flexiones", "peso muerto", "hip thrust"], does: "En la lista de ejercicios basta con decir su nombre.", expect: "selectExercise", ctx: "menu" },
      { say: ["otro ejercicio", "menú"], does: "Vuelve a la lista de ejercicios.", expect: "changeExercise" }
    ]
  },
  {
    title: "Voz y cámara", icon: "settings-outline",
    items: [
      { say: ["silencio", "sin voz"], does: "Apaga la voz del coach.", expect: "mute" },
      { say: ["activa la voz"], does: "Vuelve a encender la voz del coach.", expect: "unmute" },
      { say: ["voltea la cámara"], does: "Cambia entre cámara frontal y trasera.", expect: "flip" },
      { say: ["ayuda", "comandos"], does: "Abre esta guía.", expect: "help" }
    ]
  }
];

export const VOICE_TIPS: string[] = [
  "Activa el micrófono 🎙 de la cámara: se pone naranja cuando está escuchando.",
  "Habla claro y con normalidad, a 1–2 metros del teléfono. Cuando te entiende aparece «🎙 …» en pantalla.",
  "Con música alta o ruido, «detente» es la orden que mejor se entiende.",
  "Espera a que el coach termine de hablar antes de dar otra orden.",
  "El reconocimiento de voz de Android suele necesitar internet.",
  "La pantalla se oculta a los 3 s: tócala o di una orden para verla."
];
