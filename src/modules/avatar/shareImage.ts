/**
 * shareImage.ts - Captura una vista como imagen PNG y abre el menú de compartir.
 * react-native-view-shot se carga de forma perezosa: si aún no está instalado en el build,
 * la app NO falla; devuelve un aviso.
 */
import * as Sharing from "expo-sharing";

function loadViewShot(): any | null {
  try { return require("react-native-view-shot"); } catch { return null; }
}

export async function shareViewAsImage(viewRef: any): Promise<{ error?: string }> {
  const VS = loadViewShot();
  if (!VS?.captureRef) return { error: "Falta instalar react-native-view-shot y generar un nuevo build (ver instrucciones)." };
  try {
    const uri: string = await VS.captureRef(viewRef, { format: "png", quality: 1, result: "tmpfile" });
    if (!(await Sharing.isAvailableAsync())) return { error: "Compartir no está disponible en este dispositivo." };
    await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Compartir mi perfil" });
    return {};
  } catch {
    return { error: "No se pudo crear la imagen para compartir." };
  }
}
