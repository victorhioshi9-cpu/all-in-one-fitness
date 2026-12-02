/**
 * PoseAnimator.tsx - Muñeco animado (Skia) que ejecuta la pose correcta del ejercicio.
 * - Resalta en naranja los segmentos del músculo principal.
 * - Muestra de forma tenue el otro extremo del recorrido ("fantasma").
 * - Fases con etiqueta ("Baja", "Sube"…), pausa y velocidad 0.5× / 1×.
 * Sin dependencias nativas nuevas (Skia ya está instalado).
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { Canvas, Circle, Group, Path, Skia, type SkPath } from "@shopify/react-native-skia";
import { colors, radius, spacing } from "@/theme/colors";
import { Icon } from "@/components/Icon";
import type { MuscleId } from "@/modules/muscles/muscles";
import { CANVAS, lerpPose, solve, type Drawing, type Part, type Pattern, type P } from "./skeleton";
import { patternForExercise } from "./patterns";

const BODY = "#5b5b7d";
const DIM = "#3a3a52";
const WIDTH: Record<Part, number> = { torso: 20, thigh: 17, shank: 13, ua: 12, fa: 10, foot: 8, head: 0 };

/** Qué segmentos del muñeco representan cada músculo. */
const MUSCLE_PARTS: Record<MuscleId, Part[]> = {
  chest: ["torso"], shoulders: ["ua"], traps: ["torso"], upper_back: ["torso"], lats: ["torso"],
  lower_back: ["torso"], biceps: ["ua"], triceps: ["ua"], forearms: ["fa"], abs: ["torso"],
  obliques: ["torso"], glutes: ["thigh"], quads: ["thigh"], hamstrings: ["thigh"],
  adductors: ["thigh"], calves: ["shank"]
};
export const partsForMuscles = (ms: MuscleId[]): Part[] => Array.from(new Set(ms.flatMap((m) => MUSCLE_PARTS[m] ?? [])));

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

// Duraciones base (ms) de cada tramo del ciclo
const T_TO_B = 1800, HOLD_B = 250, T_TO_A = 1200, HOLD_A = 350, T_ISO = 3200;

function timeline(pt: Pattern, ms: number): { t: number; label: string } {
  if (pt.isometric) {
    const u = (ms % T_ISO) / T_ISO;
    return { t: 0.5 + 0.5 * Math.sin(u * Math.PI * 2), label: pt.toB };
  }
  const total = T_TO_B + HOLD_B + T_TO_A + HOLD_A;
  const x = ms % total;
  if (x < T_TO_B) return { t: easeInOut(x / T_TO_B), label: pt.toB };
  if (x < T_TO_B + HOLD_B) return { t: 1, label: pt.toB };
  if (x < T_TO_B + HOLD_B + T_TO_A) return { t: 1 - easeInOut((x - T_TO_B - HOLD_B) / T_TO_A), label: pt.toA };
  return { t: 0, label: pt.toA };
}

function segPath(segs: { a: P; b: P }[]): SkPath {
  const p = Skia.Path.Make();
  for (const s of segs) { p.moveTo(s.a.x, s.a.y); p.lineTo(s.b.x, s.b.y); }
  return p;
}
const linePath = (a: P, b: P): SkPath => segPath([{ a, b }]);

export const PoseAnimator: React.FC<{
  exerciseId: string;
  width?: number;
  highlight?: Part[];
  showControls?: boolean;
}> = ({ exerciseId, width = 280, highlight = [], showControls = true }) => {
  const found = useMemo(() => patternForExercise(exerciseId), [exerciseId]);
  const [playing, setPlaying] = useState(true);
  const [slow, setSlow] = useState(false);
  const [frame, setFrame] = useState<{ t: number; label: string }>({ t: 0, label: "" });
  const clock = useRef(0);          // tiempo acumulado del ciclo (ms)
  const last = useRef(0);

  useEffect(() => {
    if (!found || !playing) return;
    let raf = 0;
    let lastRender = 0;
    last.current = Date.now();
    const loop = () => {
      const now = Date.now();
      clock.current += (now - last.current) * (slow ? 0.5 : 1);
      last.current = now;
      if (now - lastRender >= 33) {                   // ~30 fps
        lastRender = now;
        setFrame(timeline(found.pattern, clock.current));
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [found, playing, slow]);

  // Al cambiar de ejercicio se reinicia el ciclo
  useEffect(() => { clock.current = 0; setFrame({ t: 0, label: "" }); }, [exerciseId]);

  const scale = width / CANVAS.w;
  const height = CANVAS.h * scale;

  const scene = useMemo(() => {
    if (!found) return null;
    const pt = found.pattern;
    const ghostA = solve(pt, pt.a), ghostB = solve(pt, pt.b);
    return {
      ghost: segPath([...ghostA.segs, ...ghostB.segs].filter((s) => s.part !== "foot")),
      scenery: (pt.scenery ?? []).map((s) => ({ path: linePath(s.a, s.b), w: s.w })),
      ground: linePath({ x: 16, y: CANVAS.ground }, { x: CANVAS.w - 16, y: CANVAS.ground })
    };
  }, [found]);

  const cur: Drawing | null = useMemo(
    () => (found ? solve(found.pattern, lerpPose(found.pattern.a, found.pattern.b, frame.t)) : null),
    [found, frame.t]
  );

  if (!found || !cur || !scene) return null;
  const pt = found.pattern;
  const hl = new Set<Part>(highlight);

  const paths = cur.segs.map((s) => ({ s, path: linePath(s.a, s.b) }));
  const hand = found.hand ?? "none";

  return (
    <View style={{ alignItems: "center" }}>
      <View style={{ width, height }}>
        <Canvas style={{ width, height }}>
          {/* Escala del lienzo */}
          <Group transform={[{ scale }]}>
            {pt.ground !== false && <Path path={scene.ground} style="stroke" strokeWidth={2} color="#2c2c40" />}
            {scene.scenery.map((s, i) => (
              <Path key={`sc${i}`} path={s.path} style="stroke" strokeWidth={s.w} strokeCap="round" color="#2a2a3d" />
            ))}
            {pt.cableTo && (
              <Path path={linePath(cur.wrist, pt.cableTo)} style="stroke" strokeWidth={1.5} color="#6b6b88" />
            )}
            {/* Fantasma: ambos extremos del recorrido */}
            <Path path={scene.ghost} style="stroke" strokeWidth={2} strokeCap="round" color="rgba(255,255,255,0.10)" />

            {/* Pierna trasera (zancadas) */}
            {cur.dimSegs?.map((s, i) => (
              <Path key={`d${i}`} path={linePath(s.a, s.b)} style="stroke" strokeWidth={WIDTH[s.part]} strokeCap="round" color={DIM} />
            ))}

            {/* Resplandor de los músculos trabajados */}
            {paths.filter(({ s }) => hl.has(s.part)).map(({ s, path }, i) => (
              <Path key={`g${i}`} path={path} style="stroke" strokeWidth={WIDTH[s.part] + 9} strokeCap="round" color="rgba(255,107,53,0.22)" />
            ))}

            {/* Cuerpo */}
            {paths.map(({ s, path }, i) => (
              <Path key={`b${i}`} path={path} style="stroke" strokeWidth={WIDTH[s.part]} strokeCap="round"
                color={hl.has(s.part) ? colors.accent : BODY} />
            ))}
            <Circle cx={cur.head.c.x} cy={cur.head.c.y} r={cur.head.r} color={BODY} />

            {/* Placa de pie (prensa) */}
            {pt.footPlate && cur.ankle && (
              <Path path={linePath({ x: cur.ankle.x - 8, y: cur.ankle.y - 30 }, { x: cur.ankle.x + 8, y: cur.ankle.y + 30 })}
                style="stroke" strokeWidth={6} strokeCap="round" color="#c9c9d6" />
            )}

            {/* Implemento en la mano */}
            {cur.wrists.map((w, i) =>
              hand === "plate" ? (
                <React.Fragment key={`h${i}`}>
                  <Circle cx={w.x} cy={w.y} r={15} color="#1b1b2a" />
                  <Circle cx={w.x} cy={w.y} r={15} color="#d7d7e2" style="stroke" strokeWidth={3} />
                </React.Fragment>
              ) : hand === "dumbbell" ? (
                <Circle key={`h${i}`} cx={w.x} cy={w.y} r={7} color="#d7d7e2" />
              ) : null
            )}
          </Group>
        </Canvas>
      </View>

      {showControls && (
        <View style={styles.controls}>
          <View style={styles.phase}>
            <Text style={styles.phaseText}>{frame.label || pt.toB}</Text>
          </View>
          <Pressable onPress={() => setPlaying((p) => !p)} style={styles.ctrlBtn} hitSlop={8}>
            <Icon name={playing ? "pause" : "play"} size={16} color={colors.bright} />
          </Pressable>
          <Pressable onPress={() => setSlow((s) => !s)} style={[styles.ctrlBtn, slow && styles.ctrlOn]} hitSlop={8}>
            <Text style={[styles.ctrlText, slow && { color: "#08080c" }]}>0.5×</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
};


const styles = StyleSheet.create({
  controls: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm },
  phase: { backgroundColor: colors.accentDim, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.xl, minWidth: 90, alignItems: "center" },
  phaseText: { color: colors.accent, fontFamily: "Inter-ExtraBold", fontSize: 13 },
  ctrlBtn: { backgroundColor: colors.surface, borderRadius: radius.xl, paddingHorizontal: spacing.md, paddingVertical: 6, borderWidth: 1, borderColor: colors.line },
  ctrlOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  ctrlText: { color: colors.bright, fontFamily: "Inter-ExtraBold", fontSize: 12 }
});
