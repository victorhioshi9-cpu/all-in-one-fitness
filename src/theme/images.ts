/**
 * images.ts - Imágenes locales de la app (assets/img/*.jpg).
 * Metro necesita `require` con ruta estática, por eso van todas aquí.
 * Para usar fotos reales, reemplaza los JPG manteniendo el nombre
 * (o regenera las portadas con `python3 scripts/generate-covers.py`).
 */
import type { ImageSourcePropType } from "react-native";
import { EXERCISE_IMAGES } from "./exerciseImages";
import { ROUTINE_IMAGES } from "./routineImages";

export type CoverKey = "free_weight" | "machine" | "cable" | "calisthenic" | "cardio";

export const COVERS: Record<CoverKey, ImageSourcePropType> = {
  free_weight: require("../../assets/img/cover_free_weight.jpg"),
  machine: require("../../assets/img/cover_machine.jpg"),
  cable: require("../../assets/img/cover_cable.jpg"),
  calisthenic: require("../../assets/img/cover_calisthenic.jpg"),
  cardio: require("../../assets/img/cover_cardio.jpg")
};

export const HERO_HOME: ImageSourcePropType = require("../../assets/img/hero_home.jpg");

/** Imagen del ejercicio si existe (assets/exercises/<id>.jpg); si no, la portada de su categoría. */
export function exerciseImageSource(exerciseId: string, category: CoverKey): ImageSourcePropType {
  return EXERCISE_IMAGES[exerciseId] ?? COVERS[category];
}

/** Foto de la rutina si existe (assets/routines/<id>.jpg); si no, la portada por tipo. */
export function routineImageSource(routineId: string, fallback: ImageSourcePropType): ImageSourcePropType {
  return ROUTINE_IMAGES[routineId] ?? fallback;
}
