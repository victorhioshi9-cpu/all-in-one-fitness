/**
 * colors.ts - Paleta oscura de alto contraste para uso en gimnasio.
 * - Fondo casi negro puro (#08080c) con acento naranja vivo (#ff6b35) para
 *   máximo contraste incluso con sudor en pantalla y poca luz.
 * - Verde/amarillo/rojo para estados biomecánicos.
 *
 * Rediseño v0.4:
 *   - Nuevos tonos de superficie (surface / surfaceElevated) para tarjetas
 *     elevadas y modales.
 *   - Pares de gradientes (sin instalar expo-linear-gradient: se simulan con
 *     Views apilados con rgba) para cabeceras, botones y badges.
 *   - Colores por categoría de alimento para chips y badges en Nutrición.
 *   - textDim para texto secundario dentro de tarjetas elevadas.
 */
export const colors = {
  bg: "#08080c",
  bgElevated: "#101018",
  bgCard: "#13131f",
  bright: "#ffffff",
  text: "#e6e8f0",
  textMuted: "#8a8fa3",
  textDim: "#6b7280",
  dim: "#1d1f2e",

  // Superficies adicionales para el rediseño
  surface: "#16161f",
  surfaceElevated: "#1d1d2b",

  accent: "#ff6b35",
  accentDim: "rgba(255,107,53,0.18)",

  ok: "#22c55e",            // verde (fase IDLE / rep OK)
  eccentric: "#3b82f6",     // azul (bajada)
  bottom: "#facc15",        // amarillo (contracción máxima)
  concentric: "#06b6d4",    // cyan (subida)
  warning: "#f59e0b",
  error: "#ef4444",

  // --- Pares de gradientes (se simulan con Views apilados rgba) ---
  gradientPrimary: ["#ff6b35", "#ff9558"] as [string, string],
  gradientSecondary: ["#0f172a", "#1e293b"] as [string, string],
  gradientSuccess: ["#22c55e", "#16a34a"] as [string, string],

  // --- Colores por categoría de alimento ---
  catProtein: "#ef4444",   // 🔴 Proteínas
  catCarbs: "#facc15",     // 🟡 Carbohidratos
  catVeg: "#22c55e",       // 🟢 Vegetales
  catDairy: "#3b82f6",     // 🔵 Lácteos
  catFat: "#a855f7",       // 🥜 Grasas
  catSupp: "#06b6d4",      // 💊 Suplementos
  catDish: "#f97316",      // 🍽 Platillos
  catDrink: "#8b5cf6",     // 🥤 Bebidas
  catCombo: "#ec4899",     // ⭐ Combos

  // --- Cuerpo / músculos (BodyMap) ---
  muscleIdle: "#2e2e42",
  muscleSecondary: "rgba(255,107,53,0.42)",
  silhouette: "#1b1b2a",
  line: "rgba(255,255,255,0.07)"   // bordes sutiles de tarjetas
} as const;

/** Escala tipográfica (Rediseño v0.5). */
export const type = {
  display: { fontFamily: "Inter-ExtraBold", fontSize: 34, letterSpacing: -0.5 },
  title: { fontFamily: "Inter-ExtraBold", fontSize: 24, letterSpacing: -0.3 },
  heading: { fontFamily: "Inter-Bold", fontSize: 17 },
  body: { fontFamily: "Inter-Medium", fontSize: 14 },
  caption: { fontFamily: "Inter-SemiBold", fontSize: 12 },
  overline: { fontFamily: "Inter-ExtraBold", fontSize: 11, letterSpacing: 1.2 },
  metric: { fontFamily: "Inter-ExtraBold", fontSize: 28, letterSpacing: -0.5 }
};

/** Sombra suave para tarjetas elevadas. */
export const shadow = {
  card: {
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6
  }
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  xl: 24
} as const;

export const theme = {
  colors,
  spacing,
  radius,
  isDark: true
} as const;

// ---------------------------------------------------------------------------
// Rediseño v0.8 - tokens visuales nuevos (aditivos: nada de lo anterior cambia)
// ---------------------------------------------------------------------------

/** Color + degradado por tipo de ejercicio (portadas, chips, miniaturas). */
export const categoryColors = {
  free_weight: { main: "#ff6b35", gradient: ["#ff6b35", "#ff9558"] as [string, string] },
  machine: { main: "#3b82f6", gradient: ["#3b82f6", "#06b6d4"] as [string, string] },
  cable: { main: "#a855f7", gradient: ["#a855f7", "#6366f1"] as [string, string] },
  calisthenic: { main: "#22c55e", gradient: ["#22c55e", "#a3e635"] as [string, string] },
  cardio: { main: "#ef4444", gradient: ["#ef4444", "#ec4899"] as [string, string] }
} as const;

/** Degradados para capas oscuras encima de fotos/portadas (legibilidad del texto). */
export const overlay = {
  bottom: ["#08080c00", "#08080cb3", "#08080cf2"] as string[],
  soft: ["#08080c00", "#08080c99"] as string[]
};

/** Tonos "glass" para paneles translúcidos sobre imágenes. */
export const glass = {
  bg: "rgba(14,14,22,0.62)",
  border: "rgba(255,255,255,0.12)"
} as const;

/** Sombra con brillo de color (botones principales / elemento activo). */
export const glow = (color: string) => ({
  shadowColor: color,
  shadowOpacity: 0.45,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 6 },
  elevation: 8
});
