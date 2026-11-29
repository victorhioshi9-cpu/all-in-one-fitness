/**
 * useVoiceControl.ts - Escucha comandos de voz con expo-speech-recognition.
 * ----------------------------------------------------------------------------
 * - Modo continuo: sigue escuchando y se reinicia solo (Android ≤12 no soporta
 *   `continuous`, así que se relanza al terminar cada frase).
 * - Solo actúa sobre resultados FINALES, salvo órdenes seguras (pausa) que
 *   actúan al instante.
 * - Ignora el eco del propio coach (OwnSpeechFilter) y repeticiones (2.5 s).
 * - Se carga con require en try/catch: si el paquete no está instalado, la app
 *   funciona igual y el botón de micrófono avisa.
 * Necesita: `npm install expo-speech-recognition@sdk-51` + plugin + build nuevo.
 * LIMITACIÓN: el reconocedor de Android (Google) suele requerir internet y puede
 *   hacer un pitido al reiniciarse; en gimnasios ruidosos falla más.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { parseCommand, type OwnSpeechFilter, type ParsedCommand, type VoiceContext } from "./voiceCommands";

let SR: any = null;
try { SR = require("expo-speech-recognition"); } catch { SR = null; }

export const isVoiceControlAvailable = (): boolean => !!SR?.ExpoSpeechRecognitionModule;

/** Palabras que ayudan al reconocedor a acertar (pista, no obligatorio). */
const HINTS = ["inicia", "detente", "continúa", "empecemos de nuevo", "reinicia", "descanso", "terminé la serie", "más tiempo", "cuántas llevo", "silencio", "ayuda"];

/** Si el texto nuevo empieza con el anterior, devuelve solo lo nuevo (resultados acumulativos). */
export function newPart(prev: string, next: string): string {
  const p = prev.trim(), n = next.trim();
  return p && n.toLowerCase().startsWith(p.toLowerCase()) ? n.slice(p.length).trim() : n;
}

export interface VoiceControlOptions {
  getContext: () => VoiceContext;
  onCommand: (p: ParsedCommand, heard: string) => void;
  filter: OwnSpeechFilter;
  onStatus?: (msg: string) => void;
  lang?: string;
}

export function useVoiceControl(opts: VoiceControlOptions) {
  const [listening, setListening] = useState(false);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const want = useRef(false);
  const lang = useRef(opts.lang ?? "es-PE");
  const triedFallback = useRef(false);
  const lastText = useRef("");
  const lastFire = useRef({ key: "", at: 0 });
  const restart = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rapid = useRef<number[]>([]);          // marcas de tiempo de reinicios para detectar bucles

  const begin = useCallback(() => {
    if (!SR || !want.current) return;
    try {
      SR.ExpoSpeechRecognitionModule.start({
        lang: lang.current, interimResults: true, continuous: true, maxAlternatives: 1,
        contextualStrings: HINTS
      });
    } catch (err) {
      optsRef.current.onStatus?.("No se pudo iniciar el reconocimiento de voz");
      want.current = false; setListening(false);
    }
  }, []);

  const stopListening = useCallback(() => {
    want.current = false;
    if (restart.current) clearTimeout(restart.current);
    try { SR?.ExpoSpeechRecognitionModule.abort(); } catch { /* ignorar */ }
    setListening(false);
  }, []);

  const handleText = useCallback((raw: string, isFinal: boolean) => {
    const { filter, getContext, onCommand } = optsRef.current;
    const text = newPart(lastText.current, raw);
    lastText.current = isFinal ? "" : raw;
    if (!text) return;
    const now = Date.now();
    if (filter.isEcho(text, now)) return;                       // es el propio coach
    const parsed = parseCommand(text, getContext());
    if (!parsed) return;
    if (!isFinal && !parsed.instant) return;                    // solo la pausa actúa sin esperar
    const key = JSON.stringify(parsed.cmd);
    if (key === lastFire.current.key && now - lastFire.current.at < 2500) return;
    lastFire.current = { key, at: now };
    onCommand(parsed, text);
  }, []);

  useEffect(() => {
    if (!SR) return;
    const M = SR.ExpoSpeechRecognitionModule;
    const subs: { remove: () => void }[] = [
      M.addListener("start", () => { lastText.current = ""; setListening(true); }),
      M.addListener("result", (e: any) => handleText(e?.results?.[0]?.transcript ?? "", !!e?.isFinal)),
      M.addListener("end", () => {
        lastText.current = "";
        if (!want.current) { setListening(false); return; }
        // Anti-bucle: más de 8 reinicios en 10 s = algo falla; se detiene.
        const now = Date.now();
        rapid.current = rapid.current.filter((t) => now - t < 10000).concat(now);
        if (rapid.current.length > 8) {
          optsRef.current.onStatus?.("El micrófono se reinicia sin parar. Revisa tu conexión o el permiso.");
          want.current = false; setListening(false); return;
        }
        restart.current = setTimeout(begin, 350);
      }),
      M.addListener("error", (e: any) => {
        const code = e?.error;
        if (code === "no-speech" || code === "aborted" || code === "speech-timeout") return;   // normales: 'end' reinicia
        if (code === "language-not-supported" && !triedFallback.current) {
          triedFallback.current = true; lang.current = "es-ES"; return;                          // reintenta con es-ES
        }
        if (code === "network") optsRef.current.onStatus?.("Sin internet: el reconocimiento de voz de Android lo necesita.");
        else if (code === "not-allowed" || code === "service-not-allowed") optsRef.current.onStatus?.("Permiso de micrófono/voz denegado.");
        else if (code === "language-not-supported") optsRef.current.onStatus?.("Tu teléfono no tiene el idioma español para voz.");
        else optsRef.current.onStatus?.(`Voz: ${e?.message ?? code ?? "error"}`);
        if (code !== "audio-capture" && code !== "busy") { want.current = false; setListening(false); }
      })
    ];
    return () => {
      subs.forEach((s) => s.remove());
      if (restart.current) clearTimeout(restart.current);
      try { M.abort(); } catch { /* ignorar */ }
    };
  }, [begin, handleText]);

  const startListening = useCallback(async () => {
    if (!SR) { optsRef.current.onStatus?.("Falta instalar expo-speech-recognition (ver CAMBIOS_v0.8)."); return false; }
    try {
      const perm = await SR.ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm?.granted) { optsRef.current.onStatus?.("Necesito permiso de micrófono y reconocimiento de voz."); return false; }
    } catch { /* si falla el permiso, start() informará */ }
    want.current = true; rapid.current = []; triedFallback.current = false; lang.current = optsRef.current.lang ?? "es-PE";
    begin();
    return true;
  }, [begin]);

  const toggle = useCallback(() => { if (want.current) stopListening(); else startListening(); }, [startListening, stopListening]);

  return { listening, toggle, start: startListening, stop: stopListening, available: isVoiceControlAvailable() };
}
