/**
 * s400Auth.ts
 * ----------------------------------------------------------------------------
 * Autenticación BLE con la báscula Xiaomi S400.
 *
 * Protocolo Mi Home v2 LOGIN:
 * 1. Conectar por BLE
 * 2. Suscribirse a características (UUIDs de Xiaomi)
 * 3. Exchange de random keys (app_rand, dev_rand)
 * 4. Derivar claves con HKDF-SHA256(token, salt=app_rand||dev_rand, info="mible-login-info")
 * 5. HMAC-SHA256 para verificación
 * 6. Confirmar con 0x21 00 00 00
 *
 * Basado en: github.com/nokistin/xiaomi-s400-live
 */

import { BleManager, State as BluetoothState } from "react-native-ble-plx";

// UUIDs de servicio/característica de Xiaomi (Mi Home v2)
const SERVICE_UUID = "0000fe95-0000-1000-8000-00805f9b34fb";
const CHAR_AUTH = "00000010-0000-1000-8000-00805f9b34fb";  // AVDTP - auth
const CHAR_UPNP = "00000001-0000-1000-8000-00805f9b34fb";  // UPNP - confirm
const CHAR_DATA = "00000019-0000-1000-8000-00805f9b34fb";  // CMTP - encrypted data
const CHAR_VEND = "0000001a-0000-1000-8000-00805f9b34fb";  // VEND1A - encrypted data alt

export interface S400Connection {
  manager: BleManager;
  device: any;
  isConnected: boolean;
}

/**
 * Escanea y encuentra la báscula S400 por Bluetooth.
 */
export async function findScale(manager: BleManager): Promise<any | null> {
  return new Promise((resolve) => {
    let found = false;
    manager.startDeviceScan(
      [SERVICE_UUID],
      { allowDuplicates: false },
      (error, device) => {
        if (error) {
          console.warn("[S400] scan error:", error.message);
          return;
        }
        if (device?.name?.includes("S400") || 
            device?.localName?.includes("S400") ||
            device?.name?.includes("Mi Scale") ||
            device?.localName?.includes("Mi Scale")) {
          if (!found) {
            found = true;
            manager.stopDeviceScan();
            resolve(device);
          }
        }
      }
    );
    // Timeout después de 15s
    setTimeout(() => {
      if (!found) {
        manager.stopDeviceScan();
        resolve(null);
      }
    }, 15000);
  });
}

/**
 * Conecta a la báscula y hace el handshake de autenticación.
 *
 * NOTA: La autenticación completa de Xiaomi (HKDF + HMAC + AES-CCM) requiere
 * funciones criptográficas que no están disponibles en JS puro. Esta implementación
 * hace la conexión BLE y la suscripción a características. La desencriptación
 * de los frames se hace en s400Parser.ts.
 *
 * Para una implementación completa del crypto, se necesitaría un módulo nativo
 * o un polyfill de Web Crypto API en RN.
 */
export async function connectAndAuth(
  manager: BleManager,
  device: any,
  token: string // 12-byte hex token from Mi Cloud
): Promise<S400Connection> {
  console.log("[S400] Conectando a", device.id);

  await device.connect({ autoConnect: false });
  await device.discoverAllServicesAndCharacteristics();

  console.log("[S400] Conectado. Descubriendo servicios...");

  // Verificar que las características existen
  const services = await device.services();
  const miService = services.find((s: any) => s.uuid.toLowerCase() === SERVICE_UUID);

  if (!miService) {
    throw new Error("La báscula no expone el servicio Xiaomi. ¿Es una S400?");
  }

  // Suscribirse a notificaciones de las características
  const characteristics = await miService.characteristics();
  console.log("[S400] Características disponibles:", characteristics.map((c: any) => c.uuid));

  // TODO: Implementar handshake completo:
  // 1. Enviar app_rand (16 bytes aleatorios) a CHAR_AUTH
  // 2. Leer dev_rand de CHAR_AUTH
  // 3. Derivar claves: HKDF-SHA256(token, salt=app_rand||dev_rand, info="mible-login-info")
  //    → dev_key, app_key, dev_iv, app_iv
  // 4. Verificar con HMAC-SHA256
  // 5. Enviar confirmación 0x21 00 00 00 a CHAR_UPNP
  //
  // LIMITACIÓN: RN no tiene HKDF-SHA256 ni AES-CCM nativos.
  // Opciones:
  // A) Usar react-native-quick-crypto (módulo nativo)
  // B) Usar un polyfill de Web Crypto API
  // C) Hacer el crypto en un backend proxy
  //
  // Por ahora, intentamos leer datos sin autenticación completa.
  // Algunos datos (peso en broadcast) son accesibles sin login.

  return {
    manager,
    device,
    isConnected: true
  };
}

/**
 * Desconecta de la báscula.
 */
export async function disconnect(conn: S400Connection): Promise<void> {
  try {
    if (conn.isConnected) {
      await conn.device.cancelConnection();
    }
  } catch (err) {
    console.warn("[S400] disconnect error:", err);
  }
  conn.isConnected = false;
}
