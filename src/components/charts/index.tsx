/**
 * charts - Gráficas ligeras sin dependencias nuevas.
 *   BarChart  (Views)  - barras con meta opcional (pasos, sueño, volumen)
 *   LineChart (Skia)   - línea con relleno degradado (peso)
 *   HBarList  (Views)  - barras horizontales (volumen por músculo)
 *   DeltaPill          - ▲/▼ con porcentaje, coloreado según sea bueno o malo
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, StyleSheet, Animated, Easing } from "react-native";
import { Canvas, Circle, LinearGradient, Path, Skia, vec } from "@shopify/react-native-skia";
import { colors, radius, spacing } from "@/theme/colors";

/** Valor 0→1 que sube suavemente al montar y cada vez que cambia `key` (animación de entrada de las gráficas). */
function useGrow(key: unknown, duration = 700): number {
  const anim = useRef(new Animated.Value(0)).current;
  const [k, setK] = useState(0);
  useEffect(() => {
    const id = anim.addListener(({ value }) => setK(value));
    return () => anim.removeListener(id);
  }, [anim]);
  useEffect(() => {
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [key, duration, anim]);
  return k;
}

// ---------------------------------------------------------------------------
export interface BarDatum { label: string; value: number | null; highlight?: boolean }

export const BarChart: React.FC<{
  data: BarDatum[];
  height?: number;
  goal?: number;
  goalLabel?: string;
  color?: string;
  /** Mostrar etiqueta cada N barras (por defecto: automático). */
  labelEvery?: number;
}> = ({ data, height = 130, goal, goalLabel, color = colors.accent, labelEvery }) => {
  const max = Math.max(1, goal ? goal * 1.15 : 0, ...data.map((d) => d.value ?? 0));
  const every = labelEvery ?? (data.length > 16 ? 5 : data.length > 9 ? 2 : 1);
  const goalY = goal ? (goal / max) * height : null;
  const grow = useGrow(data.map((d) => d.value ?? 0).join(","));
  return (
    <View>
      <View style={{ height, flexDirection: "row", alignItems: "flex-end", gap: data.length > 20 ? 2 : 5 }}>
        {goalY !== null && (
          <View pointerEvents="none" style={[styles.goalLine, { bottom: goalY }]}>
            {goalLabel ? <Text style={styles.goalText}>{goalLabel}</Text> : null}
          </View>
        )}
        {data.map((d, i) => {
          const v = d.value ?? 0;
          const h = (v > 0 ? Math.max(3, (v / max) * height) : 3) * grow;
          const reached = goal ? v >= goal : false;
          return (
            <View key={i} style={{ flex: 1, height, justifyContent: "flex-end" }}>
              <View
                style={{
                  height: Math.max(2, h), borderTopLeftRadius: 6, borderTopRightRadius: 6, borderBottomLeftRadius: 2, borderBottomRightRadius: 2,
                  backgroundColor: v <= 0 ? colors.dim : reached ? colors.ok : d.highlight ? colors.accent : color,
                  opacity: v <= 0 ? 0.5 : 1
                }}
              />
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: "row", gap: data.length > 20 ? 2 : 5, marginTop: 4 }}>
        {data.map((d, i) => (
          <Text key={i} numberOfLines={1} style={[styles.axis, { flex: 1 }]}>
            {i % every === 0 || i === data.length - 1 ? d.label : ""}
          </Text>
        ))}
      </View>
    </View>
  );
};

// ---------------------------------------------------------------------------
export interface LinePoint { t: number; v: number }

export const LineChart: React.FC<{
  points: LinePoint[];
  width: number;
  height?: number;
  color?: string;
  unit?: string;
  startLabel?: string;
  endLabel?: string;
  /** Línea de meta (p. ej. peso objetivo). Entra en la escala del eje. */
  goal?: number;
  goalLabel?: string;
}> = ({ points, width, height = 150, color = colors.accent, unit = "", startLabel, endLabel, goal, goalLabel }) => {
  const padX = 8, padTop = 14, padBottom = 8;
  const geo = useMemo(() => {
    if (points.length === 0) return null;
    const ts = points.map((p) => p.t), vs = points.map((p) => p.v);
    const tMin = Math.min(...ts), tMax = Math.max(...ts);
    let vMin = Math.min(...vs, ...(goal !== undefined ? [goal] : [])), vMax = Math.max(...vs, ...(goal !== undefined ? [goal] : []));
    if (vMax - vMin < 0.8) { const mid = (vMax + vMin) / 2; vMin = mid - 0.5; vMax = mid + 0.5; }
    const span = vMax - vMin;
    vMin -= span * 0.12; vMax += span * 0.12;
    const w = width - padX * 2, h = height - padTop - padBottom;
    const xy = points.map((p) => ({
      x: padX + (tMax === tMin ? w / 2 : ((p.t - tMin) / (tMax - tMin)) * w),
      y: padTop + (1 - (p.v - vMin) / (vMax - vMin)) * h
    }));
    const line = Skia.Path.Make();
    const fill = Skia.Path.Make();
    xy.forEach((q, i) => (i === 0 ? line.moveTo(q.x, q.y) : line.lineTo(q.x, q.y)));
    if (xy.length > 1) {
      fill.moveTo(xy[0].x, height - padBottom);
      xy.forEach((q) => fill.lineTo(q.x, q.y));
      fill.lineTo(xy[xy.length - 1].x, height - padBottom);
      fill.close();
    }
    const goalY = goal !== undefined ? padTop + (1 - (goal - vMin) / (vMax - vMin)) * h : null;
    return { xy, line, fill, goalY, vMin: Math.min(...vs), vMax: Math.max(...vs) };
  }, [points, width, height, goal]);
  const draw = useGrow(points.map((p) => p.v).join(","), 900);

  if (!geo) return <Text style={styles.empty}>Sin datos todavía</Text>;
  const last = geo.xy[geo.xy.length - 1];
  return (
    <View>
      <View style={{ width, height }}>
        <Canvas style={{ width, height }}>
          {geo.xy.length > 1 && (
            <Path path={geo.fill} style="fill" opacity={draw}>
              <LinearGradient start={vec(0, padTop)} end={vec(0, height)} colors={[color + "55", color + "00"]} />
            </Path>
          )}
          {geo.xy.length > 1 && <Path path={geo.line} style="stroke" strokeWidth={2.5} strokeJoin="round" strokeCap="round" color={color} start={0} end={draw} />}
          {geo.xy.length <= 40 && geo.xy.map((q, i) => <Circle key={i} cx={q.x} cy={q.y} r={3} color={color} />)}
          <Circle cx={last.x} cy={last.y} r={5.5} color={colors.bg} opacity={draw} />
          <Circle cx={last.x} cy={last.y} r={4} color={color} opacity={draw} />
        </Canvas>
        {geo.goalY !== null && (
          <View pointerEvents="none" style={[styles.goalLine, { top: geo.goalY }]}>
            {goalLabel ? <Text style={styles.goalText}>{goalLabel}</Text> : null}
          </View>
        )}
        <Text style={[styles.lineMax]}>{geo.vMax.toFixed(1)}{unit}</Text>
        <Text style={[styles.lineMin]}>{geo.vMin.toFixed(1)}{unit}</Text>
      </View>
      {(startLabel || endLabel) && (
        <View style={styles.lineLabels}>
          <Text style={styles.axis}>{startLabel}</Text>
          <Text style={styles.axis}>{endLabel}</Text>
        </View>
      )}
    </View>
  );
};

// ---------------------------------------------------------------------------
export const HBarList: React.FC<{
  rows: { label: string; value: number }[];
  unit?: string;
  color?: string;
  max?: number;
}> = ({ rows, unit = "kg", color = colors.accent, max }) => {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  const grow = useGrow(rows.map((r) => r.value).join(","));
  if (rows.length === 0) return <Text style={styles.empty}>Sin datos todavía</Text>;
  return (
    <View style={{ gap: spacing.sm }}>
      {rows.map((r) => (
        <View key={r.label} style={styles.hRow}>
          <Text style={styles.hLabel} numberOfLines={1}>{r.label}</Text>
          <View style={styles.hTrack}>
            <View style={{ width: `${Math.max(3, (r.value / top) * 100 * grow)}%`, height: "100%", backgroundColor: color, borderRadius: 6 }} />
          </View>
          <Text style={styles.hValue}>{Math.round(r.value).toLocaleString("es-PE")}{unit ? ` ${unit}` : ""}</Text>
        </View>
      ))}
    </View>
  );
};

// ---------------------------------------------------------------------------
export const DeltaPill: React.FC<{
  delta: number | null;
  goodWhenUp?: boolean;
  suffix?: string;
  decimals?: number;
}> = ({ delta, goodWhenUp = true, suffix = "%", decimals = 0 }) => {
  if (delta === null || !Number.isFinite(delta)) return <Text style={styles.deltaNone}>—</Text>;
  const flat = Math.abs(delta) < Math.pow(10, -decimals) / 2;
  const up = delta > 0;
  const good = flat ? null : up === goodWhenUp;
  const c = good === null ? colors.textMuted : good ? colors.ok : colors.error;
  return (
    <Text style={[styles.delta, { color: c }]}>
      {flat ? "＝" : up ? "▲" : "▼"} {Math.abs(delta).toFixed(decimals)}{suffix}
    </Text>
  );
};

const styles = StyleSheet.create({
  axis: { color: colors.textDim, fontSize: 10, textAlign: "center" },
  empty: { color: colors.textMuted, fontSize: 13, paddingVertical: spacing.lg, textAlign: "center" },
  goalLine: { position: "absolute", left: 0, right: 0, borderTopWidth: 1, borderColor: "rgba(34,197,94,0.6)", borderStyle: "dashed", zIndex: 2 },
  goalText: { position: "absolute", right: 0, top: -14, color: colors.ok, fontSize: 10, fontFamily: "Inter-Bold" },
  lineMax: { position: "absolute", left: 6, top: 0, color: colors.textDim, fontSize: 10 },
  lineMin: { position: "absolute", left: 6, bottom: 0, color: colors.textDim, fontSize: 10 },
  lineLabels: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 8, marginTop: 2 },
  hRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  hLabel: { width: 86, color: colors.text, fontSize: 12, fontFamily: "Inter-SemiBold" },
  hTrack: { flex: 1, height: 12, backgroundColor: colors.dim, borderRadius: 6, overflow: "hidden" },
  hValue: { width: 74, textAlign: "right", color: colors.textMuted, fontSize: 11, fontFamily: "Inter-Bold" },
  delta: { fontSize: 12, fontFamily: "Inter-ExtraBold" },
  deltaNone: { color: colors.textDim, fontSize: 12 }
});
