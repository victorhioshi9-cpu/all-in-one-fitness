/**
 * WelcomeSplash.tsx - Pantalla de bienvenida / carga de TITAN WARRIOR.
 * Fondo: video en bucle (assets/video/titan_intro.mp4) con el casco ardiendo.
 * Encima: mensaje de bienvenida y frase con degradado "llama".
 * Dura un mínimo de ~3.2 s y como máximo ~8 s mientras termina el arranque.
 * Toca la pantalla para entrar en cuanto el arranque haya terminado.
 * Si el video no puede reproducirse, muestra el casco estático como respaldo.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, Image, Animated, Easing, StyleSheet, Pressable, useWindowDimensions } from "react-native";
import { Video, ResizeMode } from "expo-av";
import { colors } from "@/theme/colors";

const MIN_MS = 3200;
const MAX_MS = 8000;

// Degradado "llama": dorado claro → dorado → naranja → rojo
const FLAME_STOPS = ["#ffe08a", "#f2b230", "#ff7a1a", "#e0192a"];

function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function flameColor(t: number): string {
  const segs = FLAME_STOPS.length - 1;
  const pos = Math.min(Math.max(t, 0), 1) * segs;
  const i = Math.min(Math.floor(pos), segs - 1);
  const f = pos - i;
  const a = hexToRgb(FLAME_STOPS[i]);
  const b = hexToRgb(FLAME_STOPS[i + 1]);
  const c = a.map((v, k) => Math.round(v + (b[k] - v) * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** Texto con degradado: cada letra lleva su color interpolado. */
const GradientText: React.FC<{ text: string; style: any }> = ({ text, style }) => {
  const chars = Array.from(text);
  return (
    <Text style={style}>
      {chars.map((ch, i) => (
        <Text key={i} style={{ color: flameColor(chars.length <= 1 ? 0 : i / (chars.length - 1)) }}>
          {ch}
        </Text>
      ))}
    </Text>
  );
};

/** Si el video lanza un error al dibujarse, lo contiene y avisa para mostrar el casco estático. */
class VideoBoundary extends React.Component<{ onFail: () => void; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: any) {
    console.warn("[WelcomeSplash] el video falló al dibujarse:", e?.message || e);
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export const WelcomeSplash: React.FC<{ ready: boolean; onDone: () => void }> = ({ ready, onDone }) => {
  const { width, height } = useWindowDimensions();
  const [elapsed, setElapsed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const finishing = useRef(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const master = useRef(new Animated.Value(1)).current;
  const videoA = useRef(new Animated.Value(0)).current;
  const welcomeA = useRef(new Animated.Value(0)).current;
  const titanA = useRef(new Animated.Value(0)).current;
  const textA = useRef(new Animated.Value(0)).current;
  const flameA = useRef(new Animated.Value(0)).current;
  const flicker = useRef(new Animated.Value(1)).current;
  const progress = useRef(new Animated.Value(0)).current;

  const finish = useCallback(() => {
    if (finishing.current) return;
    finishing.current = true;
    Animated.timing(master, { toValue: 0, duration: 350, useNativeDriver: true }).start(() => onDoneRef.current());
  }, [master]);

  useEffect(() => {
    const ease = Easing.out(Easing.cubic);
    const fadeIn = (v: Animated.Value, delay: number, dur = 600) =>
      Animated.timing(v, { toValue: 1, duration: dur, delay, easing: ease, useNativeDriver: true });

    Animated.parallel([
      fadeIn(videoA, 0, 900),
      fadeIn(welcomeA, 700),
      fadeIn(titanA, 1000),
      fadeIn(textA, 1500),
      fadeIn(flameA, 2000, 700)
    ]).start();

    const flickerLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(flicker, { toValue: 0.82, duration: 420, useNativeDriver: true }),
        Animated.timing(flicker, { toValue: 1, duration: 520, useNativeDriver: true }),
        Animated.timing(flicker, { toValue: 0.9, duration: 300, useNativeDriver: true }),
        Animated.timing(flicker, { toValue: 1, duration: 480, useNativeDriver: true })
      ])
    );
    flickerLoop.start();
    Animated.timing(progress, { toValue: 1, duration: MIN_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: false }).start();

    const t1 = setTimeout(() => setElapsed(true), MIN_MS);
    const t2 = setTimeout(finish, MAX_MS);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      flickerLoop.stop();
    };
  }, [finish, flameA, flicker, progress, textA, titanA, videoA, welcomeA]);

  useEffect(() => {
    if (elapsed && ready) finish();
  }, [elapsed, ready, finish]);

  const up = (v: Animated.Value) => ({
    opacity: v,
    transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }]
  });

  const barW = Math.min(width * 0.56, 260);
  // En pantallas bajas se reduce un poco la tipografía para que todo quepa
  const k = Math.min(1, Math.max(0.78, height / 800));

  return (
    <Animated.View style={[styles.root, { opacity: master }]}>
      <Pressable style={styles.fill} onPress={() => { if (ready) finish(); }}>
        {/* Fondo: video del casco ardiendo (o casco estático si falla) */}
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: videoA }]} pointerEvents="none">
          {!videoFailed ? (
            <VideoBoundary onFail={() => setVideoFailed(true)}>
              <Video
                source={require("../../assets/video/titan_intro.mp4")}
                style={StyleSheet.absoluteFill}
                resizeMode={ResizeMode.COVER}
                shouldPlay
                isLooping
                isMuted
                onError={(e) => {
                  console.warn("[WelcomeSplash] video falló:", e);
                  setVideoFailed(true);
                }}
              />
            </VideoBoundary>
          ) : (
            <View style={[styles.fallback, { top: height * 0.355 - 95 }]}>
              <Image source={require("../../assets/icon.png")} style={styles.fallbackLogo} resizeMode="contain" />
            </View>
          )}
        </Animated.View>

        {/* Texto por delante */}
        <View style={[styles.content, { paddingTop: height * 0.545 }]}>
          <Animated.Text style={[styles.welcome, { fontSize: 28 * k }, up(welcomeA)]}>BIENVENIDO,</Animated.Text>
          <Animated.Text style={[styles.titan, { fontSize: 68 * k, lineHeight: 72 * k }, up(titanA)]}>TITAN</Animated.Text>

          <Animated.Text style={[styles.message, { fontSize: 16 * k, lineHeight: 24 * k }, up(textA)]}>
            El día de hoy comienza tu cambio como todo un guerrero. No te rindas.
          </Animated.Text>

          <Animated.View style={[styles.flameWrap, up(flameA)]}>
            <Animated.View style={{ opacity: flicker }}>
              <GradientText
                text="¡ENCIENDE LA FLAMA DE LA LUCHA EN TI!"
                style={[styles.flame, { fontSize: 27 * k, lineHeight: 33 * k }]}
              />
            </Animated.View>
          </Animated.View>

          <View style={[styles.track, { width: barW }]}>
            <Animated.View
              style={[
                styles.fillBar,
                { width: progress.interpolate({ inputRange: [0, 1], outputRange: [0, barW] }) }
              ]}
            />
          </View>
        </View>

        {ready && elapsed && <Text style={styles.tap}>TOCA PARA ENTRAR</Text>}
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.bg, zIndex: 100 },
  fill: { flex: 1 },
  content: { flex: 1, alignItems: "center", paddingHorizontal: 32 },
  fallback: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  fallbackLogo: { width: 190, height: 190 },
  welcome: {
    color: colors.bright, fontFamily: "sans-serif-condensed", fontWeight: "700",
    letterSpacing: 4, textAlign: "center",
    textShadowColor: "rgba(0,0,0,0.8)", textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 }
  },
  titan: {
    color: colors.accent, fontFamily: "sans-serif-condensed", fontWeight: "700",
    letterSpacing: 6, textAlign: "center",
    textShadowColor: "rgba(242,178,48,0.45)", textShadowRadius: 18, textShadowOffset: { width: 0, height: 0 }
  },
  message: {
    color: colors.text, textAlign: "center", marginTop: 12, maxWidth: 330, fontWeight: "500",
    textShadowColor: "rgba(0,0,0,0.85)", textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 }
  },
  flameWrap: { marginTop: 20, maxWidth: 340 },
  flame: {
    fontFamily: "sans-serif-condensed", fontWeight: "700",
    letterSpacing: 1.2, textAlign: "center",
    textShadowColor: "rgba(255,90,20,0.55)", textShadowRadius: 14, textShadowOffset: { width: 0, height: 0 }
  },
  track: {
    height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.08)",
    overflow: "hidden", marginTop: 28
  },
  fillBar: { height: 4, borderRadius: 2, backgroundColor: colors.accent },
  tap: {
    position: "absolute", bottom: 36, alignSelf: "center", color: colors.textMuted,
    fontFamily: "sans-serif-condensed", fontWeight: "700", fontSize: 12, letterSpacing: 2
  }
});
