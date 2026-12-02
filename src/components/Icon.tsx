/**
 * Icon.tsx - Iconos vectoriales (Ionicons de @expo/vector-icons, que ya viene
 * incluido con Expo). Sustituye a los emojis en la navegación y las tarjetas.
 */
import React from "react";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@/theme/colors";

export type IconName = React.ComponentProps<typeof Ionicons>["name"];

export const Icon: React.FC<{ name: IconName; size?: number; color?: string }> = ({
  name, size = 22, color = colors.text
}) => <Ionicons name={name} size={size} color={color} />;

/**
 * Glyph - convierte los "emojis" que vienen en los datos (rutinas, opciones, etc.) en
 * iconos vectoriales consistentes. Nunca pinta el emoji crudo: si no hay equivalente,
 * usa un icono genérico de fitness.
 */
const GLYPHS: Record<string, IconName> = {
  "🏋": "barbell", "🏋‍♂": "barbell", "♂": "male", "♀": "female", "🪑": "desktop-outline", "🚶": "walk",
  "🏃": "walk", "💪": "fitness", "🔥": "flame", "⚖": "scale-outline", "🍚": "restaurant", "📊": "stats-chart",
  "🥩": "nutrition", "🌱": "leaf", "⚡": "flash", "🎯": "flag", "👩": "person", "👨": "person", "🧑": "person",
  "🎂": "gift-outline", "📐": "resize-outline", "📏": "resize-outline", "📸": "camera", "🗓": "calendar",
  "📅": "calendar", "✏": "create-outline", "😴": "moon", "⏱": "stopwatch-outline", "💡": "bulb-outline",
  "📝": "document-text-outline", "📋": "clipboard-outline", "✕": "close", "🛠": "construct", "🔗": "link",
  "🤸": "body", "🔍": "search", "🔄": "refresh", "🎙": "mic", "⚠": "warning", "✅": "checkmark-circle",
  "🔧": "build", "🔎": "search", "📈": "trending-up", "🍽": "restaurant", "🏆": "trophy", "✓": "checkmark",
  "🦵": "body", "🧘": "accessibility", "📦": "cube-outline", "🎣": "hardware-chip-outline", "☁": "cloud-outline", "📷": "camera", "💧": "water", "🥛": "water-outline", "🍶": "water-outline", "👟": "footsteps",
  "❤": "heart", "🫀": "heart", "💤": "moon", "😰": "pulse", "🧠": "bulb", "📡": "radio-outline", "🟢": "ellipse", "📥": "download-outline", "➕": "add", "🌐": "globe-outline", "💊": "medkit"
};

export const Glyph: React.FC<{ emoji: string; size?: number; color?: string }> = ({ emoji, size = 22, color = colors.accent }) => {
  const key = (emoji ?? "").replace(/\uFE0F/g, "").trim();
  const name = GLYPHS[key] ?? GLYPHS[key.split("\u200D")[0]] ?? "fitness-outline";
  return <Ionicons name={name} size={size} color={color} />;
};
