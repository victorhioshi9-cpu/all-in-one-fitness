/**
 * gen-exercise-images.js - Genera src/theme/exerciseImages.ts a partir de assets/exercises/*.{jpg,jpeg,png,webp}
 * Uso: node scripts/gen-exercise-images.js
 */
const fs = require("fs");
const path = require("path");
const dir = path.join(__dirname, "..", "assets", "exercises");
const out = path.join(__dirname, "..", "src", "theme", "exerciseImages.ts");
const files = fs.readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort();
const entries = files.map((f) => `  ${JSON.stringify(path.parse(f).name)}: require("../../assets/exercises/${f}")`);
const body = `/**
 * exerciseImages.ts - GENERADO por scripts/gen-exercise-images.js (no editar a mano).
 * Imágenes en assets/exercises/<id>.jpg|png. Sin imagen => se usa la portada de la categoría.
 */
import type { ImageSourcePropType } from "react-native";

export const EXERCISE_IMAGES: Record<string, ImageSourcePropType> = {${entries.length ? "\n" + entries.join(",\n") + "\n" : ""}};
`;
fs.writeFileSync(out, body);
console.log(`exerciseImages.ts generado con ${files.length} imagen(es).`);
