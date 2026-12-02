/**
 * gen-exercise-images.js - Genera los mapas de imágenes opcionales:
 *   assets/exercises/<id-ejercicio>.(jpg|png|webp)  ->  src/theme/exerciseImages.ts
 *   assets/routines/<id-rutina>.(jpg|png|webp)      ->  src/theme/routineImages.ts
 * Uso: node scripts/gen-exercise-images.js
 */
const fs = require("fs");
const path = require("path");

function gen(folder, outFile, exportName, doc) {
  const dir = path.join(__dirname, "..", "assets", folder);
  const out = path.join(__dirname, "..", "src", "theme", outFile);
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort() : [];
  const entries = files.map((f) => `  ${JSON.stringify(path.parse(f).name)}: require("../../assets/${folder}/${f}")`);
  const body = `/**
 * ${outFile} - GENERADO por scripts/gen-exercise-images.js (no editar a mano).
 * ${doc}
 */
import type { ImageSourcePropType } from "react-native";

export const ${exportName}: Record<string, ImageSourcePropType> = {${entries.length ? "\n" + entries.join(",\n") + "\n" : ""}};
`;
  fs.writeFileSync(out, body);
  console.log(`${outFile}: ${files.length} imagen(es).`);
}

gen("exercises", "exerciseImages.ts", "EXERCISE_IMAGES", "Imagen por ejercicio (assets/exercises/<id>.jpg). Sin imagen => portada de la categoría.");
gen("routines", "routineImages.ts", "ROUTINE_IMAGES", "Imagen por rutina (assets/routines/<id>.jpg). Sin imagen => portada por tipo.");
