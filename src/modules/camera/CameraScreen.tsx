/**
 * CameraScreen.tsx — Versión funcional simple (v0.3.5)
 * ----------------------------------------------------------------------------
 * Versión sin react-native-reanimated, sin Skia overlay, sin pose detection.
 * Solo preview de cámara + selector de ejercicio + steppers grandes.
 *
 * Cambios v0.3.5:
 *   - Selección directa: al tocar un ejercicio, se inicia la cámara al instante
 *     (sin botón "Iniciar cámara").
 *   - Buscador de ejercicios (filtro por texto).
 *   - Categorías collapsables (tap header para mostrar/ocultar ejercicios).
 *   - Catálogo ampliado a 41 ejercicios.
 */
import React, { useState, useRef, useMemo, useEffect } from "react";
import {
  View, Text, StyleSheet, Pressable, ScrollView, useWindowDimensions,
  ActivityIndicator, Linking, Alert, TextInput, Keyboard, AppState, Switch, Vibration, Animated
} from "react-native";
import { Camera, useCameraPermission, useCameraDevice } from "react-native-vision-camera";
import { useIsFocused, useRoute } from "@react-navigation/native";
import { useKeepAwake } from "expo-keep-awake";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { recordSet, setRestForSet } from "@/modules/persistence/sessionRecorder";
import { audioCoach, isVoiceAvailable } from "@/modules/audioCoach/audioCoach";
import * as cues from "@/modules/audioCoach/coachCues";
import { Icon } from "@/components/Icon";
import { useVoiceControl, isVoiceControlAvailable } from "@/modules/voice/useVoiceControl";
import { OwnSpeechFilter, describeCommand, type ParsedCommand } from "@/modules/voice/voiceCommands";
import { VoiceGuide } from "@/modules/voice/VoiceGuide";

import { EXERCISE_PRESETS, type ExercisePreset } from "@/modules/biomechanics/exercisePresets";
import { colors, spacing, radius } from "@/theme/colors";
import { usePoseDetection } from "./hooks/usePoseDetection";
import { LiveFormEngine, EMPTY_SNAPSHOT, type LiveSnapshot } from "@/modules/biomechanics/liveFormEngine";
import { FormGuideBox } from "./FormGuideBox";
import {
  GOAL_META, isCompound, recommendRestSeconds, formatRest, type TrainingGoal
} from "./restRecommendation";

// ============================================================================
// SkeletonPoints — DEBE definirse ANTES de CameraScreen (const no se hoistinga)
// ============================================================================
const SKELETON_CONNECTIONS: [string, string][] = [
  ["leftShoulderPosition", "rightShoulderPosition"],
  ["leftShoulderPosition", "leftElbowPosition"], ["leftElbowPosition", "leftWristPosition"],
  ["rightShoulderPosition", "rightElbowPosition"], ["rightElbowPosition", "rightWristPosition"],
  ["leftShoulderPosition", "leftHipPosition"], ["rightShoulderPosition", "rightHipPosition"],
  ["leftHipPosition", "rightHipPosition"],
  ["leftHipPosition", "leftKneePosition"], ["leftKneePosition", "leftAnklePosition"],
  ["rightHipPosition", "rightKneePosition"], ["rightKneePosition", "rightAnklePosition"],
  ["nosePosition", "leftEyePosition"], ["nosePosition", "rightEyePosition"],
  ["leftEyePosition", "leftEarPosition"], ["rightEyePosition", "rightEarPosition"]
];

const SkeletonPoints: React.FC<{ pose: any; width: number; height: number; mirror: boolean }> = ({ pose, width, height, mirror }) => {
  if (!pose || !pose._hasData || width <= 0 || height <= 0) return null;

  // Tamaño REAL del frame (vertical), enviado por el worklet.
  const srcW: number = pose._frameW || 480;
  const srcH: number = pose._frameH || 640;

  // <Camera> usa resizeMode="cover": el frame se escala hasta CUBRIR la vista
  // y se recorta lo que sobra, centrado. Replicamos exactamente esa transformación.
  const scale = Math.max(width / srcW, height / srcH);
  const offX = (srcW * scale - width) / 2;
  const offY = (srcH * scale - height) / 2;

  const getLM = (name: string): { x: number; y: number } | null => {
    const x = pose[name + "_x"];
    const y = pose[name + "_y"];
    if (typeof x !== "number" || typeof y !== "number") return null;
    let px = x * scale - offX;
    const py = y * scale - offY;
    if (mirror) px = width - px; // cámara frontal = espejo
    return { x: px, y: py };
  };

  const lmNames = [
    "leftShoulderPosition", "rightShoulderPosition",
    "leftElbowPosition", "rightElbowPosition",
    "leftWristPosition", "rightWristPosition",
    "leftHipPosition", "rightHipPosition",
    "leftKneePosition", "rightKneePosition",
    "leftAnklePosition", "rightAnklePosition",
    "nosePosition", "leftEyePosition", "rightEyePosition",
    "leftEarPosition", "rightEarPosition"
  ];

  const points: React.ReactNode[] = lmNames.map((name) => {
    const lm = getLM(name);
    if (!lm) return null;
    return (
      <View key={`pt-${name}`} style={{
        position: "absolute", left: lm.x - 6, top: lm.y - 6,
        width: 12, height: 12, borderRadius: 6, backgroundColor: "#fbbf24",
        borderWidth: 2, borderColor: "#fff"
      }} />
    );
  }).filter(Boolean);

  const lines: React.ReactNode[] = SKELETON_CONNECTIONS.map(([a, b], i) => {
    const la = getLM(a);
    const lb = getLM(b);
    if (!la || !lb) return null;
    const dx = lb.x - la.x, dy = lb.y - la.y;
    const length = Math.sqrt(dx * dx + dy * dy);
    if (length < 2) return null;
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    // React Native rota alrededor del CENTRO de la vista: se coloca la línea
    // centrada en el punto medio del segmento (antes quedaba desplazada).
    const midX = (la.x + lb.x) / 2, midY = (la.y + lb.y) / 2;
    return (
      <View key={`ln-${i}`} style={{
        position: "absolute", left: midX - length / 2, top: midY - 2, width: length, height: 4,
        backgroundColor: colors.error, borderRadius: 2,
        transform: [{ rotate: `${angle}deg` }]
      }} />
    );
  }).filter(Boolean);

  return (
    <View style={{ position: "absolute", top: 0, left: 0, width, height }} pointerEvents="none">
      {lines}
      {points}
    </View>
  );
};

type Mode = "select_exercise" | "tracking";

type ExerciseCategory = ExercisePreset["category"];
const CATEGORY_ORDER: ExerciseCategory[] = ["free_weight", "machine", "cable", "calisthenic", "cardio"];
const CATEGORY_META: Record<ExerciseCategory, { label: string; emoji: string; color: string }> = {
  free_weight: { label: "Pesas libres", emoji: "🏋️", color: colors.accent },
  machine: { label: "Máquinas", emoji: "🛠️", color: colors.concentric },
  cable: { label: "Poleas / cables", emoji: "🔗", color: colors.bottom },
  calisthenic: { label: "Calistenia", emoji: "🤸", color: colors.ok },
  cardio: { label: "Cardio", emoji: "🔥", color: colors.error }
};

export const CameraScreen: React.FC = () => {
  useKeepAwake();
  const { width, height } = useWindowDimensions();
  const cameraPerm = useCameraPermission();
  const [cameraPosition, setCameraPosition] = useState<"front" | "back">("back");
  const device = useCameraDevice(cameraPosition);

  const [mode, setMode] = useState<Mode>("select_exercise");
  const [preset, setPreset] = useState<ExercisePreset>(EXERCISE_PRESETS.squat);
  const [targetReps, setTargetReps] = useState(8);
  // Peso extra: solo se muestra/usa si el usuario lo activa (peso corporal = apagado).
  const [useExtraWeight, setUseExtraWeight] = useState(false);
  const [weight, setWeight] = useState(20);
  const [count, setCount] = useState(0);
  // Objetivo editable: reps + meta de entrenamiento (define el descanso sugerido).
  const [goal, setGoal] = useState<TrainingGoal>("hypertrophy");
  const [goalOpen, setGoalOpen] = useState(false);
  // --- Descanso entre series ---
  // Mientras se descansa se APAGA la cámara y la detección de pose (no hay
  // movimiento que contar, ahorra batería y evita falsos conteos).
  const [resting, setResting] = useState(false);
  const [restLeft, setRestLeft] = useState(0);
  const [setNumber, setSetNumber] = useState(1);

  // --- v0.7: voz del coach + guardado de cada serie en SQLite ---
  const [voiceOn, setVoiceOn] = useState(true);
  const [prBanner, setPrBanner] = useState<string | null>(null);
  const throttler = useRef(new cues.CueThrottler()).current;
  const lastSetIdRef = useRef<string | null>(null);
  const recordedRef = useRef(false);        // la serie en curso ya se guardó
  const restStartRef = useRef(0);
  const restTotalRef = useRef(0);
  const prevCountRef = useRef(0);
  const readySpokenRef = useRef(false);
  // --- v0.8: comandos de voz, pausa real y cuenta regresiva de preparación ---
  const [paused, setPaused] = useState(false);
  const [heard, setHeard] = useState<string | null>(null);
  const ownSpeech = useRef(new OwnSpeechFilter()).current;      // evita que el coach se obedezca a sí mismo
  const prepTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const heardTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showHeard = (text: string, ms = 2200) => {
    setHeard(text);
    if (heardTimer.current) clearTimeout(heardTimer.current);
    heardTimer.current = setTimeout(() => setHeard(null), ms);
  };
  // --- v0.8.1: el HUD se oculta a los 3 s mientras grabas; reaparece al tocar o con una orden ---
  const HUD_HIDE_MS = 3000;
  const [helpOpen, setHelpOpen] = useState(false);
  const [hudVisible, setHudVisible] = useState(true);
  const hudVisibleRef = useRef(true);
  const hudAnim = useRef(new Animated.Value(1)).current;
  const hudTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoHideRef = useRef(false);
  const fadeHud = (to: 0 | 1) =>
    Animated.timing(hudAnim, { toValue: to, duration: to === 1 ? 180 : 450, useNativeDriver: true }).start();
  const wakeHud = () => {
    if (hudTimer.current) clearTimeout(hudTimer.current);
    if (!hudVisibleRef.current) { hudVisibleRef.current = true; setHudVisible(true); fadeHud(1); }
    if (autoHideRef.current) {
      hudTimer.current = setTimeout(() => {
        if (!autoHideRef.current) return;
        hudVisibleRef.current = false; setHudVisible(false); fadeHud(0);
      }, HUD_HIDE_MS);
    }
  };
  const say = (text: string, urgent = false) => {
    if (!voiceOn) return;
    ownSpeech.note(text, Date.now());
    audioCoach.speak(text, urgent);
  };
  useEffect(() => {
    AsyncStorage.getItem("aio_voice_enabled").then((v) => { if (v === "0") setVoiceOn(false); }).catch(() => {});
  }, []);
  const toggleVoice = () => {
    const next = !voiceOn;
    setVoiceOn(next);
    AsyncStorage.setItem("aio_voice_enabled", next ? "1" : "0").catch(() => {});
    if (!next) audioCoach.stop();
  };
  const engineRef = useRef<LiveFormEngine | null>(null);
  const [live, setLive] = useState<LiveSnapshot>(EMPTY_SNAPSHOT);
  const [searchQuery, setSearchQuery] = useState("");
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>({});
  const cameraRef = useRef<any>(null);

  // reloadKey: cuando cambia, se re-monta TODO el componente (incluida la cámara).
  // Útil para forzar re-inicialización cuando la cámara se queda colgada.
  const [reloadKey, setReloadKey] = useState(0);

  // Tamaño REAL del contenedor de la cámara (no el de la ventana: hay header y tab bar).
  const [box, setBox] = useState({ w: width, h: height });
  // La cámara solo debe estar activa si la pestaña está visible y la app en primer plano.
  const isFocused = useIsFocused();
  const [appActive, setAppActive] = useState(AppState.currentState === "active");
  const lastCamErrRef = useRef(0);

  // Al volver a esta pestaña, re-montar la cámara (evita que se quede colgada).
  useEffect(() => {
    if (isFocused) setReloadKey((k) => k + 1);
  }, [isFocused]);

  // Si VisionCamera reporta un error, re-montar (máx. 1 vez cada 3 s).
  const handleCameraError = (e: any) => {
    console.warn("[Camera] onError:", e?.code, e?.message);
    const now = Date.now();
    if (now - lastCamErrRef.current > 3000) {
      lastCamErrRef.current = now;
      setReloadKey((k) => k + 1);
    }
  };

  // AppState listener: al volver a la app DESDE BACKGROUND (no desde inactive),
  // re-montar la cámara. Solo disparamos en transición background→active,
  // NO en inactive→active (eso pasa al abrir modals/alerts y causaría recargas
  // constantes que cierran la cámara).
  const appStateRef = useRef(AppState.currentState);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextAppState) => {
      const prev = appStateRef.current;
      appStateRef.current = nextAppState;
      setAppActive(nextAppState === "active");
      // SOLO recargar si venimos de "background" (la app estuvo en segundo plano).
      // "inactive" es transitorio (modal, alert) y NO debe recargar la cámara.
      if (prev === "background" && nextAppState === "active") {
        console.log("[CameraScreen] app volvió de background, re-montando cámara...");
        setReloadKey((k) => k + 1);
      }
    });
    return () => subscription.remove();
  }, []);

  // --- Toggle de pose detection ---
  // Por defecto DESACTIVADO. El frame processor con runOnJS puede causar
  // crashes nativos en algunos dispositivos. El usuario lo activa manualmente
  // con el botón "Esqueleto ON/OFF" en el HUD.
  // Si se activa y la app crashea, sabremos que el problema es el plugin nativo.
  // --- Pose detection con Google ML Kit ---
  // Hook se llama SIEMPRE (reglas de hooks). El parámetro 'active' controla.
  const { pose, fps, frameProcessor, isAvailable: poseAvailable } = usePoseDetection(mode === "tracking" && isFocused && appActive && !resting && !paused);

  // --- Motor en vivo: cuenta reps del EJERCICIO SELECCIONADO + evalúa la técnica ---
  // (reemplaza la heurística anterior de altura de cadera, que era igual para todos
  // los ejercicios y no servía para curl, press, remo, etc.)
  useEffect(() => {
    if (mode !== "tracking" || !engineRef.current || resting || paused) return;
    const snap = engineRef.current.update(pose && pose._hasData ? (pose as any) : null, Date.now());
    setCount(snap.count);
    setLive(snap);
  }, [pose, mode, resting, paused]);

  const adjustCount = (delta: number) => {
    const next = Math.max(0, count + delta);
    engineRef.current?.setCount(next);
    setCount(next);
  };

  const newSet = () => {
    engineRef.current?.reset();
    setCount(0);
    setLive(EMPTY_SNAPSHOT);
    recordedRef.current = false;
    prevCountRef.current = 0;
    readySpokenRef.current = false;
    throttler.reset();
  };

  /** Guarda en SQLite la serie en curso (una sola vez por serie). */
  const flushSet = async () => {
    if (recordedRef.current || count <= 0 || !live.supportsReps) return;
    recordedRef.current = true;
    const exerciseId = preset.id, reps = count, partial = live.partialCount;
    const extra = useExtraWeight ? weight : 0;
    try {
      const saved = await recordSet({ exerciseId, weightKg: extra, reps, partialReps: partial });
      lastSetIdRef.current = saved?.setId ?? null;
      if (saved?.isPR) {
        setPrBanner(`🏆 ¡Récord! 1RM ≈ ${Math.round(saved.est1rm)} kg`);
        say(cues.prCue);
        setTimeout(() => setPrBanner(null), 4500);
      }
    } catch (err) {
      console.warn("[Camera] no se pudo guardar la serie:", err);
      recordedRef.current = false;
    }
  };

  const goalReached = live.supportsReps && targetReps > 0 && count >= targetReps;
  const restSeconds = recommendRestSeconds(goal, isCompound(preset), live.partialCount >= 2);

  const startRest = () => {
    flushSet();
    restStartRef.current = Date.now();
    restTotalRef.current = restSeconds;
    setRestLeft(restSeconds);
    setResting(true);
    say(goalReached ? cues.setCompleteCue(count, restSeconds) : cues.restStartCue(restSeconds), true);
  };

  const endRest = () => {
    // Descanso REAL tomado (se guarda en la serie anterior para tu historial)
    if (lastSetIdRef.current && restStartRef.current > 0) {
      setRestForSet(lastSetIdRef.current, (Date.now() - restStartRef.current) / 1000).catch(() => {});
    }
    lastSetIdRef.current = null;
    restStartRef.current = 0;
    say(cues.restEndCue(setNumber + 1), true);
    setResting(false);
    setSetNumber((n) => n + 1);
    newSet();           // reset() desarma el motor: hay que volver a la posición inicial
    Vibration.vibrate([0, 250, 120, 250]);
  };

  // Al cumplir el objetivo de reps se entra solo en descanso.
  useEffect(() => {
    if (goalReached && !resting && mode === "tracking") startRest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goalReached]);

  // Cuenta atrás del descanso.
  useEffect(() => {
    if (!resting) return;
    if (paused) return;                         // "detente" congela también el descanso
    if (restLeft <= 0) { endRest(); return; }
    const tick = cues.restTickCue(restLeft, restTotalRef.current);
    if (tick) say(tick, true);
    const t = setTimeout(() => setRestLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resting, restLeft]);

  // Solo se oculta mientras se graba: no en descanso, pausa, editor de meta ni guía de voz.
  const autoHide = mode === "tracking" && !resting && !paused && !goalOpen && !helpOpen;
  autoHideRef.current = autoHide;
  useEffect(() => {
    if (autoHide) wakeHud();                    // se muestra y arranca la cuenta de 3 s
    else {                                      // fuera de grabación: siempre visible
      if (hudTimer.current) clearTimeout(hudTimer.current);
      hudVisibleRef.current = true; setHudVisible(true); fadeHud(1);
    }
    return () => { if (hudTimer.current) clearTimeout(hudTimer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoHide]);

  // --- Voz: número de cada repetición ("1, 2, … 7 última") ---
  useEffect(() => {
    if (mode !== "tracking" || resting) { prevCountRef.current = count; return; }
    if (count > prevCountRef.current) {
      const c = cues.repCue(count, targetReps);
      if (c) say(c, true);
    }
    prevCountRef.current = count;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  // --- Voz: avisa cuando el motor está armado y empieza a contar ---
  useEffect(() => {
    if (mode === "tracking" && !resting && live.armed && !readySpokenRef.current && count === 0) {
      readySpokenRef.current = true;
      say(cues.readyCue);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.armed]);

  // --- Voz: avisos de técnica / "no contó" (cortos y sin repetirse) ---
  useEffect(() => {
    if (mode !== "tracking" || resting || !live.message || live.formState !== "bad") return;
    if (throttler.allow(live.message, Date.now())) say(cues.shortenFault(live.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.message, live.formState]);

  // Al salir de la pantalla a mitad de serie, se guarda lo hecho.
  useEffect(() => {
    if (!isFocused) flushSet();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFocused]);

  // =========================================================================
  // v0.8 — COMANDOS DE VOZ
  // =========================================================================
  const exerciseList = useMemo(() => Object.values(EXERCISE_PRESETS).map((e) => ({ id: e.id, name: e.name })), []);
  const cancelPrep = () => { prepTimers.current.forEach(clearTimeout); prepTimers.current = []; };

  /** "Inicia": cuenta 3-2-1 para que te coloques y empieza una serie nueva. */
  const startWithCountdown = () => {
    cancelPrep();
    if (mode !== "tracking") { say("Elige primero un ejercicio", true); return; }
    setPaused(true);                                         // no cuenta mientras te colocas
    say("Prepárate", true);
    [["3", 1300], ["2", 2300], ["1", 3300]].forEach(([w, ms]) => prepTimers.current.push(setTimeout(() => say(String(w), true), Number(ms))));
    prepTimers.current.push(setTimeout(() => { newSet(); setPaused(false); say("¡Ya!", true); }, 4300));
  };

  const handleVoice = (p: ParsedCommand) => {
    const c = p.cmd;
    Vibration.vibrate(35);
    wakeHud();
    showHeard(`🎙 ${describeCommand(c, exerciseList)}`);
    switch (c.type) {
      case "start":
        startWithCountdown(); break;
      case "pause":
        cancelPrep(); setPaused(true); say("Pausado", true); break;
      case "resume":
        cancelPrep(); engineRef.current?.resume(); setPaused(false); say("Continuamos", true); break;
      case "reset":
        cancelPrep(); if (resting) setResting(false);
        setPaused(false); newSet(); say("De nuevo. Colócate en posición", true); break;
      case "finishSet":
        cancelPrep();
        if (count > 0) startRest(); else say("Aún no hay repeticiones", true);
        break;
      case "skipRest":
        if (resting) endRest(); break;
      case "addRest":
        setRestLeft((n) => n + c.seconds); restTotalRef.current += c.seconds;
        say(`${c.seconds} segundos más`, true); break;
      case "repeatCount":
        say(count === 1 ? "Una repetición" : `${count} repeticiones`, true); break;
      case "incr": adjustCount(1); break;
      case "decr": adjustCount(-1); break;
      case "mute":
        say("Voz desactivada", true);
        setTimeout(() => { setVoiceOn(false); AsyncStorage.setItem("aio_voice_enabled", "0").catch(() => {}); }, 1400);
        break;
      case "unmute":
        setVoiceOn(true); AsyncStorage.setItem("aio_voice_enabled", "1").catch(() => {});
        ownSpeech.note("Voz activada", Date.now()); audioCoach.speak("Voz activada", true);
        break;
      case "flip":
        setCameraPosition((x) => (x === "back" ? "front" : "back")); break;
      case "changeExercise":
        cancelPrep(); flushSet(); setPaused(false); setMode("select_exercise"); break;
      case "selectExercise": {
        const ex = EXERCISE_PRESETS[c.id];
        if (ex) { cancelPrep(); setPaused(false); selectExercise(ex); say(ex.name, true); }
        break;
      }
      case "setWeight":
        setUseExtraWeight(true); setWeight(c.kg); say(`${c.kg} kilos`, true); break;
      case "setReps":
        setTargetReps(c.reps); say(`${c.reps} repeticiones`, true); break;
      case "help":
        setHelpOpen(true);
        say("Aquí tienes los comandos", true);
        break;
    }
  };
  const voiceHandlerRef = useRef(handleVoice);
  voiceHandlerRef.current = handleVoice;

  const voice = useVoiceControl({
    getContext: () => ({ mode: mode === "tracking" ? "tracking" : "menu", resting, exercises: exerciseList }),
    onCommand: (p) => voiceHandlerRef.current(p),
    filter: ownSpeech,
    onStatus: (m) => showHeard(`⚠️ ${m}`, 5000)
  });
  // Al salir de la pantalla se apaga el micrófono y se cancela la cuenta regresiva
  useEffect(() => { if (!isFocused) { voice.stop(); cancelPrep(); } }, [isFocused]); // eslint-disable-line react-hooks/exhaustive-deps

  // --- Manejador de permiso de cámara ---
  const handleRequestCameraPermission = async () => {
    try {
      const granted = await cameraPerm.requestPermission();
      if (!granted) {
        Alert.alert(
          "Permiso de cámara bloqueado",
          "Has denegado el permiso de cámara varias veces. Android ya no muestra el diálogo.\n\n" +
          "Para concederlo, abre Ajustes → Aplicaciones → TITAN WARRIOR → Permisos → Cámara → Permitir.",
          [
            { text: "Cancelar", style: "cancel" },
            { text: "Abrir Ajustes", style: "default", onPress: () => Linking.openSettings().catch(() => {}) }
          ]
        );
      }
    } catch (err: any) {
      Alert.alert(
        "No se pudo pedir el permiso",
        "Error: " + (err?.message ?? String(err)),
        [
          { text: "OK", style: "default" },
          { text: "Abrir Ajustes", style: "default", onPress: () => Linking.openSettings().catch(() => {}) }
        ]
      );
    }
  };

  // --- Seleccionar ejercicio e ir directo a tracking ---
  const selectExercise = (ex: ExercisePreset) => {
    flushSet();                       // guarda la serie del ejercicio anterior (si quedó a medias)
    recordedRef.current = false;
    prevCountRef.current = 0;
    readySpokenRef.current = false;
    lastSetIdRef.current = null;
    throttler.reset();
    setPreset(ex);
    engineRef.current = new LiveFormEngine(ex);
    setCount(0);
    setLive(EMPTY_SNAPSHOT);
    setGoalOpen(false);
    setResting(false);
    setSetNumber(1);
    setMode("tracking");
  };

  // --- Lanzado desde la biblioteca: navigate("Main", { screen: "Coach", params: { exerciseId, nonce } }) ---
  const route = useRoute<any>();
  const launchExerciseId: string | undefined = route.params?.exerciseId;
  const launchNonce: number | undefined = route.params?.nonce;
  useEffect(() => {
    if (launchExerciseId && EXERCISE_PRESETS[launchExerciseId]) {
      selectExercise(EXERCISE_PRESETS[launchExerciseId]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launchExerciseId, launchNonce]);

  // --- Filtrar ejercicios por búsqueda ---
  const filteredExercises = useMemo(() => {
    const all = Object.values(EXERCISE_PRESETS);
    if (!searchQuery.trim()) return all;
    const q = searchQuery.toLowerCase().trim();
    return all.filter((ex) =>
      ex.name.toLowerCase().includes(q) ||
      (ex.primaryMuscle ?? "").toLowerCase().includes(q)
    );
  }, [searchQuery]);

  // --- Render: sin permiso ---
  if (!cameraPerm.hasPermission) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Permiso de cámara requerido</Text>
        <Text style={styles.hint}>
          La cámara se usa solo dentro de esta app para detectar tu postura en
          tiempo real. El video nunca sale del dispositivo.
        </Text>
        <Pressable style={styles.btn} onPress={handleRequestCameraPermission} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Text style={styles.btnText}>Conceder acceso</Text>
        </Pressable>
        <Pressable
          style={[styles.btn, { backgroundColor: "rgba(255,255,255,0.06)", marginTop: spacing.sm }]}
          onPress={() => Linking.openSettings().catch(() => {})}
        >
          <Text style={[styles.btnText, { color: colors.bright }]}>Abrir Ajustes</Text>
        </Pressable>
      </View>
    );
  }

  // --- Render: sin dispositivo ---
  if (!device) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
        <Text style={{ color: colors.textMuted, marginTop: spacing.md }}>Buscando cámara…</Text>
        <Pressable
          style={[styles.btn, { marginTop: spacing.md }]}
          onPress={() => {
            // Fuerza a useCameraDevice a volver a consultar los dispositivos.
            setCameraPosition((p) => (p === "back" ? "front" : "back"));
            setTimeout(() => setCameraPosition("back"), 400);
            setReloadKey((k) => k + 1);
          }}
        >
          <Text style={styles.btnText}>Reintentar</Text>
        </Pressable>
      </View>
    );
  }

  // --- Render: selector de ejercicio ---
  if (mode === "select_exercise") {
    return (
      <ScrollView style={styles.scroll} contentContainerStyle={styles.selectorContainer}>
        <Text style={styles.selectorTitle}>Coach AI</Text>
        <Text style={styles.selectorSubtitle}>
          Toca un ejercicio para iniciar la cámara al instante.
        </Text>
        <Pressable style={styles.voiceGuideBtn} onPress={() => setHelpOpen(true)}>
          <Icon name="mic-outline" size={18} color={colors.accent} />
          <Text style={styles.voiceGuideBtnText}>Comandos de voz: ver qué puedes decir</Text>
          <Icon name="chevron-forward" size={16} color={colors.textDim} />
        </Pressable>
        <VoiceGuide visible={helpOpen} onClose={() => setHelpOpen(false)} />

        {/* Steppers grandes */}
        <View style={styles.stepperRow}>
          <View style={styles.stepperBox}>
            <View style={styles.extraRow}>
              <Text style={styles.stepperLabel}>Peso extra</Text>
              <Switch value={useExtraWeight} onValueChange={setUseExtraWeight} />
            </View>
            {useExtraWeight ? (
              <View style={styles.stepperControls}>
                <Pressable style={styles.stepperBtn} onPress={() => setWeight((w) => Math.max(0, w - 2.5))}>
                  <Text style={styles.stepperBtnText}>−</Text>
                </Pressable>
                <Text style={styles.stepperValue}>{weight}</Text>
                <Pressable style={styles.stepperBtn} onPress={() => setWeight((w) => w + 2.5)}>
                  <Text style={styles.stepperBtnText}>+</Text>
                </Pressable>
              </View>
            ) : (
              <Text style={styles.extraOff}>Peso corporal</Text>
            )}
          </View>
          <View style={styles.stepperBox}>
            <Text style={styles.stepperLabel}>Reps objetivo</Text>
            <View style={styles.stepperControls}>
              <Pressable style={styles.stepperBtn} onPress={() => setTargetReps((r) => Math.max(1, r - 1))}>
                <Text style={styles.stepperBtnText}>−</Text>
              </Pressable>
              <Text style={styles.stepperValue}>{targetReps}</Text>
              <Pressable style={styles.stepperBtn} onPress={() => setTargetReps((r) => r + 1)}>
                <Text style={styles.stepperBtnText}>+</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* Buscador */}
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar ejercicio o músculo…"
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery("")} hitSlop={8}>
              <Text style={styles.searchClear}>✕</Text>
            </Pressable>
          )}
        </View>

        {/* Categorías con ejercicios (collapsables) */}
        {CATEGORY_ORDER.map((cat) => {
          const meta = CATEGORY_META[cat];
          const exercises = filteredExercises.filter((p) => p.category === cat);
          if (exercises.length === 0) return null;
          const isCollapsed = collapsedCats[cat] === true;

          return (
            <View key={cat} style={styles.categoryBlock}>
              <Pressable
                style={styles.categoryHeader}
                onPress={() => setCollapsedCats((c) => ({ ...c, [cat]: !isCollapsed }))}
              >
                <Text style={styles.categoryEmoji}>{meta.emoji}</Text>
                <Text style={styles.categoryLabel}>{meta.label}</Text>
                <Text style={styles.categoryCount}>{exercises.length}</Text>
                <Text style={styles.categoryChevron}>{isCollapsed ? "▸" : "▾"}</Text>
              </Pressable>

              {!isCollapsed && (
                <View style={styles.exGrid}>
                  {exercises.map((ex) => {
                    const selected = preset.id === ex.id;
                    return (
                      <Pressable
                        key={ex.id}
                        style={[styles.exCard, selected && { borderColor: meta.color, borderWidth: 2 }]}
                        onPress={() => selectExercise(ex)}
                      >
                        <View style={[styles.exStripe, { backgroundColor: meta.color }]} />
                        <Text style={styles.exEmoji}>{ex.emoji ?? "🏋️"}</Text>
                        <Text style={styles.exName}>{ex.name}</Text>
                        <Text style={styles.exMuscle}>{ex.primaryMuscle ?? ""}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          );
        })}

        <Text style={styles.footerHint}>
          {filteredExercises.length} ejercicios · Toca cualquiera para iniciar
        </Text>
      </ScrollView>
    );
  }

  // --- Render: tracking (preview de cámara + pose detection ML Kit) ---
  return (
    <View
      key={reloadKey}
      style={styles.trackingContainer}
      onTouchStart={wakeHud}
      onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={mode === "tracking" && isFocused && appActive && !resting}
        resizeMode="cover"
        onError={handleCameraError}
        photo={false}
        video={false}
        audio={false}
        frameProcessor={resting ? undefined : frameProcessor}
      />

      {/* Overlay de puntos del esqueleto: SIEMPRE visible (también con el HUD oculto) */}
      {!resting && pose && pose._hasData ? (
        <SkeletonPoints pose={pose} width={box.w} height={box.h} mirror={cameraPosition === "front"} />
      ) : null}

      {/* Estado de pose: SOLO aparece si hay un problema (cuerpo perdido / FPS bajos).
          Con el cuerpo detectado y fluido no se muestra, y al cumplir el objetivo desaparece. */}
      {!resting && live.bodyVisible && live.supportsReps && !live.armed && (
        <View style={styles.poseStatus} pointerEvents="none">
          <Text style={styles.poseStatusInfo}>
            Colócate en la posición inicial y quédate quieto un instante · ángulo {Math.round(live.angle)}°
          </Text>
        </View>
      )}
      {/* Avisos de problema (cuerpo perdido / FPS bajos): SIEMPRE visibles */}
      {!resting && !goalReached && (!live.bodyVisible || (fps > 0 && fps < 12)) && (
        <View style={styles.poseStatus} pointerEvents="none">
          {poseAvailable ? (
            <Text style={styles.poseStatusWarn}>
              {live.bodyVisible ? `FPS bajos · ${fps}` : "Esperando cuerpo… colócate de cuerpo completo"}
            </Text>
          ) : (
            <Text style={styles.poseStatusInfo}>ML Kit no disponible</Text>
          )}
        </View>
      )}

      {/* Lo que SÍ se oculta: lectura de ángulo y cuadro de técnica */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: hudAnim }]} pointerEvents="none">
      {!resting && !goalReached && live.bodyVisible && live.supportsReps && live.armed && (
        <View style={styles.poseStatus} pointerEvents="none">
          <Text style={styles.poseStatusInfo}>
            Ángulo {Math.round(live.angle)}° · cuenta al bajar de {Math.round(live.countAtDeg)}°
          </Text>
        </View>
      )}

      {/* Cuadro de técnica (transparente): verde = bien · rojo = corrige · neutro = guía.
          Al cumplir el objetivo se sustituye por el descanso recomendado. */}
      {resting ? null : (
        <FormGuideBox
          state={live.formState}
          message={live.message}
          exerciseName={preset.name}
          hint={preset.calibrationHint}
        />
      )}
      </Animated.View>

      {/* Pantalla de descanso: cámara y detección apagadas */}
      {resting && (
        <View style={styles.restOverlay}>
          <Text style={styles.restOverlayTitle}>😮‍💨 Descanso</Text>
          <Text style={styles.restOverlayTime}>{formatRest(Math.max(0, restLeft))}</Text>
          <Text style={styles.restOverlayHint}>
            Serie {setNumber} completada · {count} rep{count === 1 ? "" : "s"}
            {live.partialCount > 0 ? ` (${live.partialCount} parcial${live.partialCount === 1 ? "" : "es"})` : ""}
            {"\n"}Cámara en pausa: no se detecta movimiento mientras descansas.
          </Text>
          <View style={styles.restRow}>
            <Pressable style={styles.restBtn} onPress={() => setRestLeft((n) => Math.max(5, n - 15))}>
              <Text style={styles.restBtnText}>−15 s</Text>
            </Pressable>
            <Pressable style={styles.restBtn} onPress={() => setRestLeft((n) => n + 15)}>
              <Text style={styles.restBtnText}>+15 s</Text>
            </Pressable>
            <Pressable style={styles.restBtn} onPress={() => { setRestLeft((n) => n + 30); restTotalRef.current += 30; }}>
              <Text style={styles.restBtnText}>+30 s</Text>
            </Pressable>
          </View>
          <Pressable style={[styles.restBtn, styles.restBtnPrimary]} onPress={endRest}>
            <Text style={[styles.restBtnText, { color: colors.bg }]}>Saltar descanso · Serie {setNumber + 1}</Text>
          </Pressable>
        </View>
      )}

      {heard && (
        <View style={styles.heardBanner} pointerEvents="none">
          <Text style={styles.heardText}>{heard}</Text>
        </View>
      )}
      {paused && mode === "tracking" && (
        <View style={styles.pausedBanner} pointerEvents="none">
          <Text style={styles.pausedText}>⏸ PAUSADO · di "continúa"</Text>
        </View>
      )}
      {prBanner && (
        <View style={styles.prBanner} pointerEvents="none">
          <Text style={styles.prBannerText}>{prBanner}</Text>
        </View>
      )}

      {/* HUD mínimo (se oculta solo; mientras está oculto, un toque lo despierta) */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: hudAnim }]} pointerEvents={hudVisible ? "box-none" : "none"}>
      <View style={styles.hudTop}>
        <Pressable style={styles.hudBtn} onPress={() => { flushSet(); setMode("select_exercise"); }}>
          <Text style={styles.hudBtnText}>← Atrás</Text>
        </Pressable>
        <Text style={styles.hudTitle}>{preset.emoji} {preset.name}</Text>
        <View style={styles.hudTopRight}>
          <Pressable style={styles.hudBtn} onPress={() => setHelpOpen(true)} hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}>
            <Icon name="help-circle-outline" size={18} color="#fff" />
          </Pressable>
          <Pressable
            style={[styles.hudBtn, voice.listening && { backgroundColor: colors.accent }]}
            onPress={voice.toggle}
            hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
          >
            <Icon name={voice.listening ? "mic" : "mic-off-outline"} size={18} color={voice.listening ? colors.onAccent : isVoiceControlAvailable() ? "#fff" : "#888"} />
          </Pressable>
          <Pressable
            style={styles.hudBtn}
            onPress={toggleVoice}
            hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
          >
            <Icon name={voiceOn && isVoiceAvailable() ? "volume-high" : "volume-mute"} size={18} color="#fff" />
          </Pressable>
          <Pressable
            style={styles.hudBtn}
            onPress={() => setCameraPosition((p) => p === "back" ? "front" : "back")}
            hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
          >
            <Text style={styles.hudBtnText}>🔄</Text>
          </Pressable>
        </View>
      </View>

      {/* Editor del objetivo: reps + meta (define el descanso) */}
      {goalOpen && (
        <View style={styles.goalPanel}>
          <Text style={styles.goalTitle}>¿Cuál es tu meta?</Text>
          <View style={styles.goalChips}>
            {(Object.keys(GOAL_META) as TrainingGoal[]).map((g) => (
              <Pressable
                key={g}
                style={[styles.goalChip, goal === g && styles.goalChipOn]}
                onPress={() => setGoal(g)}
              >
                <Text style={[styles.goalChipText, goal === g && { color: colors.bg }]}>
                  {GOAL_META[g].emoji} {GOAL_META[g].label}
                </Text>
                <Text style={[styles.goalChipHint, goal === g && { color: colors.bg }]}>{GOAL_META[g].hint}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.stepperControls}>
            <Text style={styles.goalLabel}>Reps objetivo</Text>
            <Pressable style={styles.stepperBtn} onPress={() => setTargetReps((r) => Math.max(1, r - 1))}>
              <Text style={styles.stepperBtnText}>−</Text>
            </Pressable>
            <Text style={styles.stepperValue}>{targetReps}</Text>
            <Pressable style={styles.stepperBtn} onPress={() => setTargetReps((r) => r + 1)}>
              <Text style={styles.stepperBtnText}>+</Text>
            </Pressable>
          </View>
        </View>
      )}

      <View style={styles.hudBottom}>
        <View style={styles.hudStat}>
          <Text style={styles.hudStatLabel}>Reps</Text>
          <Text style={styles.hudStatValue}>{count}</Text>
          {!live.supportsReps && <Text style={styles.hudStatUnit}>isométrico</Text>}
          <View style={styles.hudStatRow}>
            <Pressable style={styles.hudStepperBtn} onPress={() => adjustCount(-1)}>
              <Text style={styles.hudStepperText}>−</Text>
            </Pressable>
            <Pressable style={styles.hudStepperBtn} onPress={() => adjustCount(1)}>
              <Text style={styles.hudStepperText}>+</Text>
            </Pressable>
          </View>
        </View>
        {useExtraWeight && (
          <View style={styles.hudStat}>
            <Text style={styles.hudStatLabel}>Peso extra</Text>
            <Text style={styles.hudStatValue}>{weight}</Text>
            <Text style={styles.hudStatUnit}>kg</Text>
          </View>
        )}
        <Pressable style={[styles.hudStat, goalReached && { borderColor: colors.ok }]} onPress={() => setGoalOpen((o) => !o)}>
          <Text style={styles.hudStatLabel}>Objetivo ✎</Text>
          <Text style={styles.hudStatValue}>{targetReps}</Text>
          <Text style={styles.hudStatUnit}>{GOAL_META[goal].label}</Text>
        </Pressable>
        {!resting && (
          <Pressable style={[styles.hudStat, { backgroundColor: colors.accent }]} onPress={count > 0 ? startRest : newSet}>
            <Text style={[styles.hudStatLabel, { color: colors.bg }]}>{count > 0 ? "Terminar" : "Reiniciar"}</Text>
            <Text style={[styles.hudStatValue, { color: colors.bg, fontSize: 18 }]}>{count > 0 ? "→ descanso" : "serie"}</Text>
          </Pressable>
        )}
      </View>
      </Animated.View>

      {/* Contador compacto: con el HUD oculto, el número de reps se queda abajo, grande y legible */}
      {mode === "tracking" && !resting && (
        <Animated.View
          pointerEvents="none"
          style={[styles.miniCountWrap, { opacity: hudAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}
        >
          <View style={styles.miniCount}>
            <Text style={styles.miniCountNum}>{count}</Text>
            <Text style={styles.miniCountSub}>/ {targetReps}</Text>
          </View>
        </Animated.View>
      )}

      {/* Mientras el HUD está oculto, un toque en cualquier parte lo despierta (sin pulsar nada debajo) */}
      {!hudVisible && autoHide && (
        <Pressable style={[StyleSheet.absoluteFill, { zIndex: 40 }]} onPress={wakeHud} />
      )}
      {/* Punto naranja: el micrófono sigue escuchando aunque el HUD esté oculto */}
      {!hudVisible && voice.listening && <View style={styles.listenDot} pointerEvents="none" />}

      <VoiceGuide visible={helpOpen} onClose={() => setHelpOpen(false)} />
    </View>
  );
};

// ============================================================================
// Styles
// ============================================================================
const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg, padding: spacing.lg },
  title: { color: colors.bright, fontSize: 22, fontWeight: "700", marginBottom: spacing.lg },
  hint: { color: colors.textMuted, fontSize: 13, textAlign: "center", marginBottom: spacing.lg, paddingHorizontal: spacing.lg, lineHeight: 19 },
  btn: { backgroundColor: colors.accent, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radius.md, alignItems: "center" },
  btnText: { color: colors.bg, fontWeight: "800", fontSize: 16 },

  // Selector
  selectorContainer: { padding: spacing.lg, paddingTop: spacing.xl + 12, paddingBottom: spacing.xxl },
  selectorTitle: { color: colors.bright, fontSize: 28, fontWeight: "800", marginBottom: spacing.xs },
  selectorSubtitle: { color: colors.textMuted, fontSize: 14, marginBottom: spacing.lg, lineHeight: 19 },

  stepperRow: { flexDirection: "row", gap: spacing.md, marginBottom: spacing.lg },
  stepperBox: { flex: 1, backgroundColor: colors.bgCard, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.dim },
  stepperLabel: { color: colors.textMuted, fontSize: 12, marginBottom: spacing.sm, textAlign: "center" },
  stepperControls: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.md },
  stepperBtn: { backgroundColor: colors.accent, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  stepperBtnText: { color: colors.bg, fontSize: 22, fontWeight: "900" },
  stepperValue: { color: colors.bright, fontSize: 22, fontWeight: "800", minWidth: 50, textAlign: "center" },

  // Buscador
  searchBox: {
    flexDirection: "row", alignItems: "center", backgroundColor: colors.bgCard,
    borderWidth: 1, borderColor: colors.dim, borderRadius: radius.md,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    marginBottom: spacing.lg, gap: spacing.sm
  },
  searchIcon: { fontSize: 16 },
  searchInput: { flex: 1, color: colors.bright, fontSize: 15, paddingVertical: 0 },
  searchClear: { color: colors.textMuted, fontSize: 16, fontWeight: "700", paddingHorizontal: 6 },

  // Categorías
  categoryBlock: { marginBottom: spacing.lg },
  categoryHeader: {
    flexDirection: "row", alignItems: "center", gap: spacing.sm,
    paddingVertical: spacing.sm, paddingHorizontal: spacing.sm,
    backgroundColor: colors.bgCard, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.dim, marginBottom: spacing.sm
  },
  categoryEmoji: { fontSize: 18 },
  categoryLabel: { color: colors.bright, fontSize: 16, fontWeight: "700", flex: 1 },
  categoryCount: { color: colors.textMuted, fontSize: 12, fontWeight: "700", backgroundColor: colors.bg, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  categoryChevron: { color: colors.textMuted, fontSize: 14, marginLeft: 4 },

  exGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  exCard: { width: "47%", backgroundColor: colors.bgCard, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.dim, position: "relative", overflow: "hidden" },
  exStripe: { position: "absolute", left: 0, top: 0, bottom: 0, width: 4 },
  exEmoji: { fontSize: 28, marginBottom: spacing.xs },
  exName: { color: colors.bright, fontSize: 14, fontWeight: "700", marginBottom: 2 },
  exMuscle: { color: colors.textMuted, fontSize: 11 },

  footerHint: { color: colors.textMuted, fontSize: 12, textAlign: "center", marginTop: spacing.md, marginBottom: spacing.xxl },

  // Tracking
  trackingContainer: { flex: 1, backgroundColor: "#000" },
  voiceGuideBtn: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.dim, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 12, marginBottom: spacing.lg },
  voiceGuideBtnText: { color: colors.text, fontWeight: "700", fontSize: 13, flex: 1 },
  miniCountWrap: { position: "absolute", bottom: 34, left: 0, right: 0, alignItems: "center", zIndex: 25 },
  miniCount: { flexDirection: "row", alignItems: "baseline", gap: 8, backgroundColor: "rgba(8,10,14,0.55)", paddingHorizontal: 26, paddingVertical: 6, borderRadius: 34 },
  miniCountNum: { color: colors.bright, fontSize: 64, fontWeight: "900", textShadowColor: "rgba(0,0,0,0.7)", textShadowRadius: 6, textShadowOffset: { width: 0, height: 2 } },
  miniCountSub: { color: "rgba(255,255,255,0.7)", fontSize: 22, fontWeight: "800" },
  listenDot: { position: "absolute", top: 18, right: 18, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent, opacity: 0.85, zIndex: 30 },
  heardBanner: { position: "absolute", top: 150, alignSelf: "center", backgroundColor: "rgba(20,20,32,0.92)", borderColor: "rgba(242,178,48,0.6)", borderWidth: 1, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, maxWidth: "90%", zIndex: 20 },
  heardText: { color: "#fff", fontWeight: "700", fontSize: 13, textAlign: "center" },
  pausedBanner: { position: "absolute", top: "42%", alignSelf: "center", backgroundColor: "rgba(0,0,0,0.7)", paddingHorizontal: 20, paddingVertical: 12, borderRadius: 16, zIndex: 20 },
  pausedText: { color: colors.prGold, fontWeight: "900", fontSize: 16 },
  prBanner: { position: "absolute", top: 96, alignSelf: "center", backgroundColor: colors.prGold, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 24, zIndex: 20 },
  prBannerText: { color: colors.onAccent, fontWeight: "900", fontSize: 15 },
  hudTop: { position: "absolute", top: 40, left: 12, right: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  hudTopRight: { flexDirection: "row", gap: 6, alignItems: "center" },
  hudBtn: { backgroundColor: "rgba(8,10,14,0.85)", paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.dim },
  hudBtnText: { color: colors.bright, fontWeight: "700", fontSize: 13 },
  hudTitle: { color: colors.bright, fontSize: 16, fontWeight: "800", backgroundColor: "rgba(8,10,14,0.85)", paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.sm },

  poseStatus: { position: "absolute", top: 90, left: 12, right: 12, alignItems: "center" },
  poseStatusOk: { backgroundColor: "rgba(34,197,94,0.9)", color: "#fff", fontSize: 12, fontWeight: "700", paddingHorizontal: spacing.md, paddingVertical: 4, borderRadius: radius.sm },
  poseStatusWarn: { backgroundColor: "rgba(245,158,11,0.9)", color: "#000", fontSize: 12, fontWeight: "700", paddingHorizontal: spacing.md, paddingVertical: 4, borderRadius: radius.sm },
  poseStatusInfo: { backgroundColor: "rgba(8,10,14,0.85)", color: colors.textMuted, fontSize: 11, fontWeight: "600", paddingHorizontal: spacing.md, paddingVertical: 4, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.dim },

  guideBox: {
    position: "absolute", top: 130, left: 12, right: 12,
    backgroundColor: "rgba(8,10,14,0.92)", padding: spacing.md,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.accent
  },
  guideTitle: { color: colors.bright, fontSize: 13, fontWeight: "800", marginBottom: 4 },
  guideText: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginBottom: 4 },
  guideMeta: { color: colors.dim, fontSize: 11, fontStyle: "italic" },

  hudBottom: { position: "absolute", bottom: 40, left: 12, right: 12, flexDirection: "row", gap: spacing.sm, justifyContent: "space-around" },
  hudStat: { backgroundColor: "rgba(8,10,14,0.85)", padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.dim, alignItems: "center", minWidth: 90 },
  hudStatLabel: { color: colors.textMuted, fontSize: 11, marginBottom: 4 },
  hudStatValue: { color: colors.bright, fontSize: 24, fontWeight: "900" },
  hudStatUnit: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  hudStatRow: { flexDirection: "row", gap: 6, marginTop: 6 },
  hudStepperBtn: { backgroundColor: colors.accent, width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  hudStepperText: { color: colors.bg, fontSize: 18, fontWeight: "900" },

  // Peso extra
  extraRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.sm },
  extraOff: { color: colors.textMuted, fontSize: 13, textAlign: "center", paddingVertical: 10 },

  // Descanso recomendado (transparente)
  restBox: {
    position: "absolute", top: 100, left: 12, right: 12, padding: 12, borderRadius: 12,
    borderWidth: 2, borderColor: colors.ok, backgroundColor: "rgba(34,197,94,0.18)"
  },
  restOverlay: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: "rgba(8,10,14,0.97)", alignItems: "center", justifyContent: "center", padding: spacing.lg
  },
  restOverlayTitle: { color: "#fff", fontSize: 22, fontWeight: "800", marginBottom: spacing.sm },
  restOverlayTime: { color: colors.accent, fontSize: 64, fontWeight: "900", marginBottom: spacing.sm },
  restOverlayHint: { color: colors.textMuted, fontSize: 13, textAlign: "center", lineHeight: 19, marginBottom: spacing.lg },
  restRow: { flexDirection: "row", gap: spacing.md, marginBottom: spacing.md },
  restBtn: { backgroundColor: "rgba(255,255,255,0.08)", paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.dim },
  restBtnPrimary: { backgroundColor: colors.accent, borderColor: colors.accent },
  restBtnText: { color: colors.bright, fontWeight: "800", fontSize: 14 },
  restTitle: { color: "#fff", fontSize: 16, fontWeight: "800" },
  restText: { color: "#fff", fontSize: 13, marginTop: 4 },

  // Editor de objetivo
  goalPanel: {
    position: "absolute", bottom: 150, left: 12, right: 12, padding: spacing.md, borderRadius: radius.md,
    backgroundColor: "rgba(8,10,14,0.92)", borderWidth: 1, borderColor: colors.accent, gap: spacing.sm
  },
  goalTitle: { color: colors.bright, fontSize: 14, fontWeight: "800" },
  goalChips: { flexDirection: "row", gap: spacing.sm },
  goalChip: { flex: 1, paddingVertical: 8, paddingHorizontal: 6, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.dim, alignItems: "center" },
  goalChipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  goalChipText: { color: colors.bright, fontSize: 12, fontWeight: "800" },
  goalChipHint: { color: colors.textMuted, fontSize: 10, marginTop: 2 },
  goalLabel: { color: colors.textMuted, fontSize: 12, marginRight: spacing.sm }
});
