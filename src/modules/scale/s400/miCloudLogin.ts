/**
 * miCloudLogin.ts
 * ----------------------------------------------------------------------------
 * Obtiene el token BLE de la báscula Xiaomi S400 desde Mi Cloud.
 * El usuario pone su email + password de su cuenta Xiaomi.
 * Basado en: github.com/nokistin/xiaomi-s400-live
 */

export interface MiCloudToken {
  token: string;
  deviceId: string;
  modelName: string;
}

/**
 * Hace login en Mi Cloud y obtiene el token BLE de la báscula S400.
 * Usa un backend proxy porque el login de Xiaomi requiere SHA1 + codificación
 * específica que no está disponible en RN sin módulos nativos.
 */
export async function loginMiCloudAndGetToken(
  email: string,
  password: string
): Promise<MiCloudToken> {
  // Paso 1: Login via proxy (el proxy hace el SHA1 + auth de Xiaomi)
  const loginResponse = await fetch("https://mi-login-proxy.workers.dev/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });

  if (!loginResponse.ok) {
    const err = await loginResponse.json().catch(() => ({}));
    throw new Error(err.message || `Login Mi Cloud falló (HTTP ${loginResponse.status})`);
  }

  const { serviceToken, userId } = await loginResponse.json();

  // Paso 2: Obtener dispositivos
  const devResponse = await fetch("https://mi-login-proxy.workers.dev/devices", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ serviceToken, userId })
  });

  if (!devResponse.ok) throw new Error("No se pudo obtener la lista de dispositivos");

  const devData = await devResponse.json();
  const devices: any[] = devData.list || [];

  // Paso 3: Buscar la báscula S400
  const scale = devices.find(d =>
    d.model?.includes("scale") ||
    d.model?.includes("s400") ||
    d.name?.toLowerCase().includes("scale") ||
    d.name?.toLowerCase().includes("báscula")
  );

  if (!scale) {
    throw new Error(
      "No se encontró la báscula S400 en tu cuenta Mi Home. " +
      "Vincula la báscula en la app Mi Home primero."
    );
  }

  if (!scale.token) {
    throw new Error("La báscula no tiene token. Desvincula y vincula de nuevo en Mi Home.");
  }

  return {
    token: scale.token,
    deviceId: scale.mac || scale.did,
    modelName: scale.model || "xiaomi.scale.s400"
  };
}
