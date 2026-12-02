/**
 * Icon.tsx - Sistema de iconos de la app.
 *
 * Usa Material Design Icons (MaterialCommunityIcons de @expo/vector-icons, que ya viene
 * con Expo: cero dependencias nuevas). Incluye iconos reales de gimnasio (mancuerna,
 * kettlebell, brazo, corredor, cinta métrica, báscula...) y un trazo uniforme en toda la app.
 *
 *  - Los nombres Ionicons que ya usa el código se traducen solos (ION_TO_MDI).
 *  - Para pedir un icono MDI directamente: name="mci:dumbbell".
 *  - Si un nombre no existe en la versión instalada, se usa el Ionicons original
 *    (nunca sale el cuadro con "?").
 *  - Para volver a Ionicons en todo: USE_MDI = false.
 */
import React from "react";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { colors } from "@/theme/colors";

type IonName = React.ComponentProps<typeof Ionicons>["name"];
export type IconName = IonName | `mci:${string}`;

const USE_MDI = true;

const ION_TO_MDI: Record<string, string> = {
  // gimnasio / cuerpo
  barbell: "dumbbell", "barbell-outline": "dumbbell", body: "arm-flex", "body-outline": "arm-flex-outline",
  fitness: "arm-flex", "fitness-outline": "dumbbell", male: "gender-male", female: "gender-female",
  "scale-outline": "scale-bathroom", "resize-outline": "tape-measure", walk: "walk", "walk-outline": "walk",
  footsteps: "shoe-sneaker", "footsteps-outline": "shoe-sneaker",
  // salud / energía
  flame: "fire", "flame-outline": "fire", flash: "lightning-bolt", "flash-outline": "lightning-bolt-outline",
  heart: "heart", "heart-outline": "heart-outline", pulse: "heart-pulse", "pulse-outline": "heart-pulse",
  "moon-outline": "moon-waning-crescent", moon: "moon-waning-crescent", water: "water", "water-outline": "water-outline",
  "leaf-outline": "sprout", leaf: "sprout", nutrition: "food-apple", "nutrition-outline": "food-apple-outline",
  "restaurant-outline": "silverware-fork-knife", restaurant: "silverware-fork-knife", medkit: "pill",
  // progreso / logros
  "stats-chart": "chart-bar", "stats-chart-outline": "chart-line-variant", "trending-up": "trending-up",
  "trending-up-outline": "trending-up", "trending-down": "trending-down", trophy: "trophy",
  "trophy-outline": "trophy-outline", "ribbon-outline": "medal-outline", "flag-outline": "flag-outline", flag: "flag-variant",
  // navegación y acciones
  home: "home-variant", "home-outline": "home-variant-outline", calendar: "calendar-month",
  "calendar-outline": "calendar-month-outline", "time-outline": "clock-outline", "timer-outline": "timer-outline",
  "stopwatch-outline": "timer-outline", "alarm-outline": "alarm", person: "account", "person-outline": "account-outline",
  camera: "camera", "camera-outline": "camera-outline", "camera-reverse-outline": "camera-flip-outline",
  "image-outline": "image-outline", "images-outline": "image-multiple-outline", "layers-outline": "layers-outline",
  "bulb-outline": "lightbulb-on-outline", bulb: "lightbulb-on", "link-outline": "link-variant", link: "link-variant",
  "list-outline": "format-list-bulleted", "log-in-outline": "login", "cloud-done-outline": "cloud-check-outline",
  "cloud-upload-outline": "cloud-upload-outline", "cloud-offline-outline": "cloud-off-outline", "cloud-outline": "cloud-outline",
  "download-outline": "download-outline", "share-outline": "share-variant-outline", "save-outline": "content-save-outline",
  search: "magnify", "search-outline": "magnify", "shuffle-outline": "shuffle-variant", "repeat-outline": "repeat",
  refresh: "refresh", "trash-outline": "trash-can-outline", play: "play", mic: "microphone-outline", "mic-outline": "microphone-outline",
  "create-outline": "pencil-outline", "gift-outline": "gift-outline", "clipboard-outline": "clipboard-text-outline",
  "document-text-outline": "note-text-outline", "desktop-outline": "sofa-outline", construct: "tools", build: "wrench-outline",
  "radio-outline": "access-point", "globe-outline": "web", "hardware-chip-outline": "chip", cube: "cube-outline", "cube-outline": "cube-outline",
  // estados / controles
  "alert-circle-outline": "alert-circle-outline", warning: "alert-outline", "warning-outline": "alert-outline",
  checkmark: "check", "checkmark-circle": "check-circle", "checkmark-done-outline": "check-all", close: "close",
  "close-circle": "close-circle", "chevron-forward": "chevron-right", "chevron-back": "chevron-left", "chevron-down": "chevron-down",
  "chevron-up": "chevron-up", "help-circle-outline": "help-circle-outline", help: "help-circle-outline",
  "information-circle-outline": "information-outline", "ellipsis-horizontal": "dots-horizontal",
  "ellipsis-horizontal-circle-outline": "dots-horizontal-circle-outline", ellipse: "circle", add: "plus",
  accessibility: "human-handsup"
};

function mdiAvailable(name: string): boolean {
  const gm = (MaterialCommunityIcons as any)?.glyphMap;
  return !gm || gm[name] !== undefined;
}

export const Icon: React.FC<{ name: IconName; size?: number; color?: string }> = ({
  name, size = 22, color = colors.text
}) => {
  const raw = String(name);
  const mdi = raw.startsWith("mci:") ? raw.slice(4) : USE_MDI ? ION_TO_MDI[raw] : undefined;
  if (mdi && mdiAvailable(mdi)) {
    // Los glifos MDI ocupan algo menos del cuadro que los Ionicons: se compensa un poco.
    return <MaterialCommunityIcons name={mdi as any} size={Math.round(size * 1.08)} color={color} />;
  }
  if (raw.startsWith("mci:")) return <Ionicons name="ellipse-outline" size={size} color={color} />; // nombre MDI inexistente
  return <Ionicons name={raw as IonName} size={size} color={color} />;
};

/**
 * Glyph - convierte los "emojis" que vienen en los datos (rutinas, opciones, etc.) en
 * iconos vectoriales consistentes. Nunca pinta el emoji crudo: si no hay equivalente,
 * usa un icono genérico de fitness.
 */
const GLYPHS: Record<string, IconName> = {
  "🏋": "mci:weight-lifter", "🏋‍♂": "mci:weight-lifter", "♂": "mci:gender-male", "♀": "mci:gender-female",
  "🪑": "mci:sofa-outline", "🚶": "mci:walk", "🏃": "mci:run", "💪": "mci:arm-flex", "🔥": "mci:fire",
  "⚖": "mci:scale-bathroom", "🍚": "mci:rice", "📊": "mci:chart-bar", "🥩": "mci:food-drumstick-outline",
  "🌱": "mci:sprout", "⚡": "mci:lightning-bolt", "🎯": "mci:target", "👩": "mci:account", "👨": "mci:account",
  "🧑": "mci:account", "🎂": "mci:gift-outline", "📐": "mci:tape-measure", "📏": "mci:tape-measure",
  "📸": "mci:camera", "🗓": "mci:calendar-month", "📅": "mci:calendar-month", "✏": "mci:pencil-outline",
  "😴": "mci:sleep", "⏱": "mci:timer-outline", "💡": "mci:lightbulb-on-outline", "📝": "mci:note-text-outline",
  "📋": "mci:clipboard-text-outline", "✕": "mci:close", "🛠": "mci:tools", "🔗": "mci:link-variant",
  "🤸": "mci:gymnastics", "🔍": "mci:magnify", "🔄": "mci:refresh", "🎙": "mci:microphone-outline",
  "⚠": "mci:alert-outline", "✅": "mci:check-circle", "🔧": "mci:wrench-outline", "🔎": "mci:magnify",
  "📈": "mci:trending-up", "🍽": "mci:silverware-fork-knife", "🏆": "mci:trophy", "✓": "mci:check",
  "🦵": "mci:dumbbell", "🧘": "mci:meditation", "📦": "mci:cube-outline", "🎣": "mci:chip", "☁": "mci:cloud-outline",
  "📷": "mci:camera", "💧": "mci:water", "🥛": "mci:water-outline", "🍶": "mci:water-outline", "👟": "mci:shoe-sneaker",
  "❤": "mci:heart", "🫀": "mci:heart-pulse", "💤": "mci:sleep", "😰": "mci:pulse", "🧠": "mci:brain",
  "📡": "mci:access-point", "🟢": "mci:circle", "📥": "mci:download-outline", "➕": "mci:plus", "🌐": "mci:web", "💊": "mci:pill"
};

export const Glyph: React.FC<{ emoji: string; size?: number; color?: string }> = ({ emoji, size = 22, color = colors.accent }) => {
  const key = (emoji ?? "").replace(/\uFE0F/g, "").trim();
  const name = GLYPHS[key] ?? GLYPHS[key.split("\u200D")[0]] ?? "mci:dumbbell";
  return <Icon name={name} size={size} color={color} />;
};
