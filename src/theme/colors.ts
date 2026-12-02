/**
 * colors.ts - Paleta oscura de alto contraste para uso en gimnasio.
 * - TITAN WARRIOR: fondo negro cálido (#0a0607) con acento dorado (#f2b230) y rojo carmesí (#c8141f)
 *   para máximo contraste incluso con sudor en pantalla y poca luz.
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
  bg: "#0a0607",
  bgElevated: "#120a0b",
  bgCard: "#171012",
  bright: "#ffffff",
  text: "#efe6e6",
  textMuted: "#a39394",
  textDim: "#948485",        // >=4.9:1 sobre fondo y tarjetas (antes 3.9:1)
  dim: "#2a1c1e",

  // Superficies adicionales para el rediseño
  surface: "#1b1214",
  surfaceElevated: "#241719",

  accent: "#f2b230",
  ember: "#c8141f",          // rojo carmesí (llamas del icono)
  emberDim: "rgba(200,20,31,0.20)",
  onAccent: "#0a0607",       // texto/iconos sobre dorado
  onEmber: "#ffffff",        // texto sobre carmesí (5.9:1)
  accentSoft: "#ffe08a",     // dorado claro, legible sobre carmesí (4.6:1)
  prGold: "#facc15",         // trofeos / récord personal
  accentDim: "rgba(242,178,48,0.18)",

  ok: "#22c55e",            // verde (fase IDLE / rep OK)
  eccentric: "#3b82f6",     // azul (bajada)
  bottom: "#facc15",        // amarillo (contracción máxima)
  concentric: "#06b6d4",    // cyan (subida)
  warning: "#f59e0b",
  error: "#ff6b6b",         // coral: distinto del carmesí de marca (ember)

  // --- Pares de gradientes (se simulan con Views apilados rgba) ---
  gradientPrimary: ["#e8a01a", "#ffd56b"] as [string, string],
  gradientSecondary: ["#1a0d0f", "#2a1416"] as [string, string],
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
  muscleIdle: "#3a2c2e",
  muscleSecondary: "rgba(242,178,48,0.42)",
  silhouette: "#1d1315",
  line: "rgba(255,200,170,0.10)"   // bordes sutiles de tarjetas
} as const;

/** Escala tipográfica (Rediseño v0.5). */
export const type = {
  display: { fontFamily: "sans-serif-condensed", fontWeight: "700" as const, fontSize: 40, letterSpacing: 0.4, textTransform: "uppercase" as const },
  title: { fontFamily: "sans-serif-condensed", fontWeight: "700" as const, fontSize: 28, letterSpacing: 0.4, textTransform: "uppercase" as const },
  heading: { fontFamily: "sans-serif-condensed", fontWeight: "700" as const, fontSize: 19, letterSpacing: 0.5, textTransform: "uppercase" as const },
  body: { fontFamily: "Inter-Medium", fontSize: 14 },
  caption: { fontFamily: "Inter-SemiBold", fontSize: 12 },
  overline: { fontFamily: "Inter-ExtraBold", fontSize: 11, letterSpacing: 1.2 },
  metric: { fontFamily: "sans-serif-condensed", fontWeight: "700" as const, fontSize: 32, letterSpacing: 0 }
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
  bottom: ["#0a060700", "#0a0607b3", "#0a0607f2"] as string[],
  soft: ["#0a060700", "#0a060799"] as string[]
};

/** Tonos "glass" para paneles translúcidos sobre imágenes. */
export const glass = {
  bg: "rgba(18,10,11,0.62)",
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
