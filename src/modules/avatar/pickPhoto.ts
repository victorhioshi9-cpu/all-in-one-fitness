/**
 * pickPhoto.ts - Elegir foto de galería o cámara con expo-image-picker.
 * Se carga de forma perezosa: si el paquete aún no está instalado en el build,
 * la app NO falla; devuelve un aviso para mostrar al usuario.
 */
export type PickResult = { uri: string } | { error: string } | null;

function loadPicker(): any | null {
  try { return require("expo-image-picker"); } catch { return null; }
}

const MISSING = "Falta instalar expo-image-picker y generar un nuevo build (ver instrucciones).";

export async function pickFromGallery(): Promise<PickResult> {
  const IP = loadPicker();
  if (!IP) return { error: MISSING };
  const res = await IP.launchImageLibraryAsync({
    mediaTypes: IP.MediaTypeOptions.Images, allowsEditing: true, aspect: [1, 1], quality: 0.7
  });
  if (res.canceled || !res.assets?.[0]?.uri) return null;
  return { uri: res.assets[0].uri };
}

export async function pickFromCamera(): Promise<PickResult> {
  const IP = loadPicker();
  if (!IP) return { error: MISSING };
  const perm = await IP.requestCameraPermissionsAsync();
  if (!perm.granted) return { error: "Permiso de cámara denegado." };
  const res = await IP.launchCameraAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.7 });
  if (res.canceled || !res.assets?.[0]?.uri) return null;
  return { uri: res.assets[0].uri };
}
