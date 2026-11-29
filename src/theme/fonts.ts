/**
 * fonts.ts - Tipografía Inter (SIL OFL), subconjunto latino en assets/fonts.
 * En Android no se combina fontFamily personalizada con fontWeight, así que
 * cada peso es su propia familia. Úsalas vía `font.bold`, etc., o mediante
 * la escala `type` de colors.ts (ya las incluye).
 */
import * as Font from "expo-font";

export const font = {
  medium: "Inter-Medium",
  semibold: "Inter-SemiBold",
  bold: "Inter-Bold",
  extrabold: "Inter-ExtraBold"
} as const;

/** Carga las fuentes. No lanza: si falla, la app usa la fuente del sistema. */
export async function loadAppFonts(): Promise<boolean> {
  try {
    await Font.loadAsync({
      [font.medium]: require("../../assets/fonts/Inter-Medium.otf"),
      [font.semibold]: require("../../assets/fonts/Inter-SemiBold.otf"),
      [font.bold]: require("../../assets/fonts/Inter-Bold.otf"),
      [font.extrabold]: require("../../assets/fonts/Inter-ExtraBold.otf")
    });
    return true;
  } catch (err) {
    console.warn("[fonts] no se pudieron cargar las fuentes Inter:", err);
    return false;
  }
}
