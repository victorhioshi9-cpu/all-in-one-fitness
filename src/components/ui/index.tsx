/**
 * ui/index.tsx - Primitivas de diseño reutilizables (Rediseño v0.5)
 *   Card, SectionHeader, Chip, PrimaryButton, ProgressRing
 */
import React from "react";
import {
  View, Text, Pressable, StyleSheet, Animated, ImageBackground, TextInput,
  type ViewStyle, type StyleProp, type ImageSourcePropType
} from "react-native";
import { Canvas, Group, Path, Rect, Skia, LinearGradient, vec } from "@shopify/react-native-skia";
import { colors, radius, spacing, type, shadow, overlay, glow } from "@/theme/colors";
import { Icon, type IconName } from "@/components/Icon";

// ---------------------------------------------------------------------------
export const Card: React.FC<{
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  elevated?: boolean;
}> = ({ children, style, onPress, elevated }) => {
  const base = [styles.card, elevated && shadow.card, style];
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [...base, pressed && { opacity: 0.85 }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={base}>{children}</View>;
};

// ---------------------------------------------------------------------------
export const SectionHeader: React.FC<{
  title: string;
  action?: string;
  onAction?: () => void;
}> = ({ title, action, onAction }) => (
  <View style={styles.sectionRow}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {action && (
      <Pressable onPress={onAction} hitSlop={10}>
        <Text style={styles.sectionAction}>{action}</Text>
      </Pressable>
    )}
  </View>
);

// ---------------------------------------------------------------------------
export const Chip: React.FC<{
  label: string;
  active?: boolean;
  icon?: IconName;
  color?: string;
  onPress?: () => void;
}> = ({ label, active, icon, color = colors.accent, onPress }) => (
  <Pressable
    onPress={onPress}
    disabled={!onPress}
    style={[
      styles.chip,
      active && { backgroundColor: color, borderColor: color }
    ]}
  >
    {icon && <Icon name={icon} size={14} color={active ? colors.onAccent : colors.textMuted} />}
    <Text style={[styles.chipText, active && { color: colors.onAccent }]}>{label}</Text>
  </Pressable>
);

// ---------------------------------------------------------------------------
export const PrimaryButton: React.FC<{
  label: string;
  icon?: IconName;
  onPress: () => void;
  variant?: "solid" | "ghost" | "dark" | "outlineDark" | "ghostLight";
  style?: StyleProp<ViewStyle>;
}> = ({ label, icon, onPress, variant = "solid", style }) => {
  const solid = variant === "solid";
  const dark = variant === "dark";
  const outlineDark = variant === "outlineDark";
  const ghostLight = variant === "ghostLight";
  const textColor = solid ? colors.onAccent : dark ? colors.bright : outlineDark ? colors.onAccent : ghostLight ? colors.onEmber : colors.accent;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        solid
          ? [{ overflow: "hidden" as const }, glow(colors.accent)]
          : dark
            ? { backgroundColor: colors.bg }
            : outlineDark
              ? { borderWidth: 2, borderColor: colors.onAccent }
              : ghostLight
                ? { borderWidth: 1.5, borderColor: colors.onEmber }
                : { borderWidth: 1, borderColor: colors.accent },
        pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
        style
      ]}
    >
      {solid && <GradientFill colors={colors.gradientPrimary} start={[0, 0]} end={[1, 1]} />}
      {icon && <Icon name={icon} size={18} color={textColor} />}
      <Text style={[styles.btnText, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
};

// ---------------------------------------------------------------------------
// Rediseño v0.8: degradados (Skia, sin dependencias nuevas), portadas con
// imagen, insignias de icono y animación de entrada.
// ---------------------------------------------------------------------------

/** Relleno degradado que ocupa todo el contenedor padre (posición absoluta). */
export const GradientFill: React.FC<{
  colors: string[];
  start?: [number, number];   // 0..1 relativo al tamaño
  end?: [number, number];
}> = ({ colors: cols, start = [0, 0], end = [1, 1] }) => {
  const [size, setSize] = React.useState({ w: 0, h: 0 });
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      {size.w > 0 && size.h > 0 && (
        <Canvas style={{ width: size.w, height: size.h }}>
          <Rect x={0} y={0} width={size.w} height={size.h}>
            <LinearGradient
              start={vec(start[0] * size.w, start[1] * size.h)}
              end={vec(end[0] * size.w, end[1] * size.h)}
              colors={cols}
            />
          </Rect>
        </Canvas>
      )}
    </View>
  );
};

/** Caja con fondo degradado. */
export const GradientBox: React.FC<{
  colors: string[];
  start?: [number, number];
  end?: [number, number];
  radius?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}> = ({ colors: cols, start, end, radius: r = radius.lg, style, children }) => (
  <View style={[{ overflow: "hidden", borderRadius: r }, style]}>
    <GradientFill colors={cols} start={start} end={end} />
    {children}
  </View>
);

/** Tarjeta con imagen de fondo + degradado oscuro abajo para que el texto se lea. */
export const ImageHero: React.FC<{
  source: ImageSourcePropType;
  height?: number;
  radius?: number;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}> = ({ source, height = 180, radius: r = radius.xl, onPress, style, children }) => {
  const body = (
    <ImageBackground
      source={source}
      resizeMode="cover"
      style={[{ height, justifyContent: "flex-end" }, style]}
      imageStyle={{ borderRadius: r }}
    >
      <GradientFill colors={overlay.bottom} start={[0, 0]} end={[0, 1]} />
      <View style={{ padding: spacing.lg }}>{children}</View>
    </ImageBackground>
  );
  const wrap = { borderRadius: r, overflow: "hidden" as const, borderWidth: 1, borderColor: colors.line };
  if (!onPress) return <View style={wrap}>{body}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [wrap, pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] }]}>
      {body}
    </Pressable>
  );
};

/** Cuadrado con icono tintado (accesos rápidos, menú "Más"). */
export const IconBadge: React.FC<{
  icon: IconName;
  color?: string;
  size?: number;
}> = ({ icon, color = colors.accent, size = 40 }) => (
  <View
    style={{
      width: size, height: size, borderRadius: size * 0.3,
      backgroundColor: color + "26", borderWidth: 1, borderColor: color + "40",
      alignItems: "center", justifyContent: "center"
    }}
  >
    <Icon name={icon} size={size * 0.5} color={color} />
  </View>
);

/** Mosaico con portada (carrusel "Explora por tipo", filtros de la biblioteca). */
export const CoverTile: React.FC<{
  source: ImageSourcePropType;
  label: string;
  sublabel?: string;
  color?: string;
  active?: boolean;
  width?: number;
  height?: number;
  onPress?: () => void;
}> = ({ source, label, sublabel, color = colors.accent, active, width = 132, height = 92, onPress }) => (
  <Pressable
    onPress={onPress}
    style={({ pressed }) => [
      {
        width, height, borderRadius: radius.lg, overflow: "hidden",
        borderWidth: active ? 2 : 1, borderColor: active ? color : colors.line
      },
      active && glow(color),
      pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] }
    ]}
  >
    <ImageBackground source={source} resizeMode="cover" style={{ flex: 1, justifyContent: "flex-end" }}>
      <GradientFill colors={overlay.bottom} start={[0, 0]} end={[0, 1]} />
      <View style={{ padding: spacing.sm + 2 }}>
        <Text style={{ color: colors.bright, fontFamily: "Inter-ExtraBold", fontSize: 14 }} numberOfLines={1}>{label}</Text>
        {sublabel ? <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: "600" }} numberOfLines={1}>{sublabel}</Text> : null}
      </View>
    </ImageBackground>
  </Pressable>
);

/**
 * Campo numérico editable tocando el número (sin tener que subir de 0.5 en 0.5).
 * - Acepta coma o punto decimal.
 * - Va confirmando el valor mientras escribes (si está dentro de min..max), así
 *   "Siguiente" siempre usa lo último escrito; al salir del campo lo ajusta al rango.
 */
export const NumberField: React.FC<{
  value: number | null;
  onChange: (n: number) => void;
  min: number;
  max: number;
  decimals?: number;
  placeholder?: string;
  style?: StyleProp<import("react-native").TextStyle>;
}> = ({ value, onChange, min, max, decimals = 1, placeholder, style }) => {
  const fmt = (n: number | null) =>
    n === null || n === undefined || Number.isNaN(n) ? "" : String(+n.toFixed(decimals));
  const [draft, setDraft] = React.useState<string | null>(null);

  const parse = (t: string): number | null => {
    const n = parseFloat(t.replace(",", "."));
    return Number.isFinite(n) ? n : null;
  };
  const finish = () => {
    if (draft === null) return;
    const n = parse(draft);
    setDraft(null);
    if (n === null) return; // vacío: conserva el valor anterior
    onChange(+Math.min(max, Math.max(min, n)).toFixed(decimals));
  };

  return (
    <TextInput
      value={draft ?? fmt(value)}
      placeholder={placeholder}
      placeholderTextColor={colors.textDim}
      keyboardType={decimals > 0 ? "decimal-pad" : "number-pad"}
      selectTextOnFocus
      maxLength={7}
      onFocus={() => setDraft(fmt(value))}
      onChangeText={(t) => {
        const clean = t.replace(/[^0-9.,]/g, "");
        setDraft(clean);
        const n = parse(clean);
        if (n !== null && n >= min && n <= max) onChange(+n.toFixed(decimals));
      }}
      onBlur={finish}
      onSubmitEditing={finish}
      style={[{ textAlign: "center", padding: 0 }, style]}
    />
  );
};

/** Aparece con fade + subida suave. `delay` en ms para escalonar bloques. */
export const FadeIn: React.FC<{
  delay?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}> = ({ delay = 0, style, children }) => {
  const v = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 420, delay, useNativeDriver: true }).start();
  }, [v, delay]);
  return (
    <Animated.View
      style={[
        style,
        { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }
      ]}
    >
      {children}
    </Animated.View>
  );
};

// ---------------------------------------------------------------------------
/** Anillo de progreso estilo Apple Fitness (Skia, con degradado y puntas redondas). */
export const ProgressRing: React.FC<{
  progress: number;            // 0..1 (se recorta; >1 = anillo completo)
  size?: number;
  stroke?: number;
  gradient?: [string, string];
  label?: string;              // texto grande al centro
  sublabel?: string;           // texto pequeño al centro
}> = ({ progress, size = 96, stroke = 10, gradient = colors.gradientPrimary, label, sublabel }) => {
  const c = size / 2;
  const r = c - stroke / 2;
  const circle = React.useMemo(() => Skia.Path.Make().addCircle(c, c, r), [c, r]);
  const p = Math.max(0.001, Math.min(1, Number.isFinite(progress) ? progress : 0));
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Canvas style={{ width: size, height: size, position: "absolute" }}>
        <Group transform={[{ rotate: -Math.PI / 2 }]} origin={vec(c, c)}>
          <Path path={circle} style="stroke" strokeWidth={stroke} color={colors.dim} />
          <Path path={circle} style="stroke" strokeWidth={stroke} strokeCap="round" start={0} end={p}>
            <LinearGradient start={vec(0, 0)} end={vec(size, size)} colors={gradient} />
          </Path>
        </Group>
      </Canvas>
      {label !== undefined && <Text style={styles.ringLabel}>{label}</Text>}
      {sublabel !== undefined && <Text style={styles.ringSub}>{sublabel}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bgCard,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.line
  },
  sectionRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    marginTop: spacing.xl, marginBottom: spacing.md
  },
  sectionTitle: { ...type.heading, color: colors.bright },
  sectionAction: { color: colors.accent, fontFamily: "Inter-Bold", fontSize: 13 },
  chip: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: spacing.md, paddingVertical: 7,
    borderRadius: radius.xl, borderWidth: 1, borderColor: colors.dim,
    backgroundColor: colors.surface
  },
  chipText: { color: colors.textMuted, fontFamily: "Inter-Bold", fontSize: 12 },
  btn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    paddingVertical: 14, paddingHorizontal: spacing.xl, borderRadius: radius.lg
  },
  btnText: { fontFamily: "sans-serif-condensed", fontWeight: "700", fontSize: 17, letterSpacing: 0.8, textTransform: "uppercase" },
  ringLabel: { color: colors.bright, fontSize: 18, fontFamily: "Inter-ExtraBold" },
  ringSub: { color: colors.textMuted, fontSize: 10, fontFamily: "Inter-Bold", marginTop: 1 }
});
