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

/**
 * Hace que TODO <Text>/<TextInput> use Inter-Medium por defecto (los que ya traen
 * fontFamily propia, como Inter-Bold o monospace, la conservan: va primero en el array).
 * Se parchea el `render` de los componentes modificando las PROPS de entrada (no el elemento
 * devuelto, porque Text devuelve un TextAncestor.Provider). Si algo no existe, no hace nada.
 */
export function applyDefaultFont(): void {
  try {
    const RN = require("react-native");
    for (const Comp of [RN.Text, RN.TextInput]) {
      const orig = Comp?.render;
      if (typeof orig !== "function" || Comp.__aioFontPatched) continue;
      Comp.render = function patchedRender(props: any, ref: any) {
        return orig.call(this, { ...props, style: [{ fontFamily: font.medium }, props?.style] }, ref);
      };
      Comp.__aioFontPatched = true;
    }
  } catch (err) {
    console.warn("[fonts] no se pudo fijar la fuente por defecto:", err);
  }
}
