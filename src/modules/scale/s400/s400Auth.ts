/**
 * s400Auth.ts v2
 * ----------------------------------------------------------------------------
 * Autenticación BLE completa con la Xiaomi Scale S400.
 * Incluye el handshake crypto: HKDF-SHA256 + HMAC-SHA256 + AES-CCM.
 */

import { BleManager } from "react-native-ble-plx";
import {
  randomBytes, deriveKeys, hmacSha256, decryptAesCcm, encryptAesCcm,
  hexToBytes, bytesToHex
} from "./s400Crypto";
import { parseLiveFrame, parseFinalFrame, type S400Event } from "./s400Parser";

const SERVICE_UUID = "0000fe95-0000-1000-8000-00805f9b34fb";
const CHAR_AVDTP = "00000019-0000-1000-8000-00805f9b34fb";  // auth + data
const CHAR_UPNP = "00000010-0000-1000-8000-00805f9b34fb";   // confirm
const CHAR_CMTP = "0000001b-0000-1000-8000-00805f9b34fb";   // encrypted data
const CHAR_VEND = "0000001a-0000-1000-8000-00805f9b34fb";   // encrypted data alt

export interface S400Connection {
  manager: BleManager;
  device: any;
  isConnected: boolean;
  keys: { devKey: Uint8Array; appKey: Uint8Array; devIv: Uint8Array; appIv: Uint8Array } | null;
  frameCounter: number;
}

const SCALE_NAME_HINTS = ["s400", "mi scale", "body composition", "ms104", "yunmai", "xmtzc"];
const SCAN_TIMEOUT_MS = 30000;

/**
 * Escanea sin filtro de UUID (muchos dispositivos Xiaomi anuncian el servicio
 * FE95 como "service data" y el filtro de Android los descartaría) y elige la
 * báscula por MAC o por nombre. Rechaza si el escaneo falla (permisos, etc.).
 */
export async function findScale(manager: BleManager, mac?: string): Promise<any | null> {
  const wantedMac = mac ? mac.replace(/[^0-9a-f]/gi, "").toUpperCase() : "";
  return new Promise((resolve, reject) => {
    let done = false;
    const seen = new Set<string>();
    const finish = (fn: () => void) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      manager.stopDeviceScan();
      fn();
    };

    const timer = setTimeout(() => {
      finish(() => {
        console.warn(`[S400] Escaneo terminado: ${seen.size} dispositivos vistos, ninguno coincide`);
        resolve(null);
      });
    }, SCAN_TIMEOUT_MS);

    manager.startDeviceScan(
      null,
      { allowDuplicates: true, scanMode: 2 /* ScanMode.LowLatency */ },
      (error, device) => {
        if (error) {
          console.warn("[S400] scan error:", error.message);
          finish(() => reject(new Error(`Error de escaneo Bluetooth: ${error.message}`)));
          return;
        }
        if (!device) return;

        const name = device.name || device.localName || "";
        if (!seen.has(device.id)) {
          seen.add(device.id);
          console.log("[S400] visto:", device.id, name || "(sin nombre)", "rssi", device.rssi);
        }

        const deviceMac = (device.id || "").replace(/[^0-9a-f]/gi, "").toUpperCase();
        const byMac = wantedMac.length === 12 && deviceMac === wantedMac;
        const lower = name.toLowerCase();
        const byName = SCALE_NAME_HINTS.some(h => lower.includes(h));

        if (byMac || byName) {
          console.log("[S400] Báscula encontrada:", device.id, name, byMac ? "(por MAC)" : "(por nombre)");
          finish(() => resolve(device));
        }
      }
    );
  });
}

/**
 * Conexión completa con handshake criptográfico.
 */
export async function connectAndAuth(
  manager: BleManager, device: any, tokenHex: string
): Promise<S400Connection> {
  console.log("[S400] Conectando a", device.id);
  await device.connect({ autoConnect: false });
  await device.discoverAllServicesAndCharacteristics();
  console.log("[S400] Conectado. Servicios descubiertos.");

  const services = await device.services();
  const miService = services.find((s: any) => s.uuid.toLowerCase() === SERVICE_UUID);
  if (!miService) throw new Error("La báscula no expone el servicio Xiaomi");

  const chars = await miService.characteristics();
  console.log("[S400] Características:", chars.map((c: any) => c.uuid));

  // --- Handshake Mi Home v2 ---
  const token = hexToBytes(tokenHex);
  const appRand = randomBytes(16);
  console.log("[S400] app_rand:", bytesToHex(appRand));

  // 1. Enviar app_rand a AVDTP
  const charAvdtp = chars.find((c: any) => c.uuid.toLowerCase() === CHAR_AVDTP);
  if (!charAvdtp) throw new Error("Característica AVDTP no encontrada");
  await charAvdtp.writeWithResponse(base64FromBytes(appRand));
  console.log("[S400] app_rand enviado");

  // 2. Leer dev_rand de AVDTP (notificación o lectura)
  const devRandData = await charAvdtp.read();
  if (!devRandData?.value) throw new Error("No se recibió dev_rand");
  const devRand = bytesFromBase64(devRandData.value);
  console.log("[S400] dev_rand:", bytesToHex(devRand));

  // 3. Derivar claves
  const keys = deriveKeys(token, appRand, devRand);
  console.log("[S400] Claves derivadas:");
  console.log("  devKey:", bytesToHex(keys.devKey));
  console.log("  appKey:", bytesToHex(keys.appKey));

  // 4. Verificar: HMAC(dev_key, dev_rand || app_rand)
  const verifyData = new Uint8Array(32);
  verifyData.set(devRand, 0);
  verifyData.set(appRand, 16);
  const appHmac = hmacSha256(keys.appKey, new Uint8Array([...appRand, ...devRand]));
  console.log("[S400] HMAC app:", bytesToHex(appHmac));

  // Enviar HMAC de verificación
  await charAvdtp.writeWithResponse(base64FromBytes(appHmac));

  // 5. Confirmar con 0x21 00 00 00 en UPNP
  const charUpnp = chars.find((c: any) => c.uuid.toLowerCase() === CHAR_UPNP);
  if (charUpnp) {
    await charUpnp.writeWithResponse(base64FromBytes(new Uint8Array([0x21, 0x00, 0x00, 0x00])));
    console.log("[S400] Confirmación enviada");
  }

  console.log("[S400] ✅ Handshake completo. Listo para recibir datos.");

  return {
    manager, device, isConnected: true, keys, frameCounter: 0
  };
}

/**
 * Suscribe a notificaciones de datos y los descifra.
 * Llama onEvent por cada frame (live o final) recibido.
 */
export function subscribeToData(
  conn: S400Connection,
  onEvent: (event: S400Event) => void
): () => void {
  if (!conn.keys) return () => {};

  const { devKey, devIv } = conn.keys;
  let counter = 0;

  // Buscar característica de datos cifrados (CMTP o VEND)
  const setupSubscription = async () => {
    const services = await conn.device.services();
    const miService = services.find((s: any) => s.uuid.toLowerCase() === SERVICE_UUID);
    if (!miService) return;

    const chars = await miService.characteristics();
    const dataChar = chars.find((c: any) =>
      c.uuid.toLowerCase() === CHAR_CMTP || c.uuid.toLowerCase() === CHAR_VEND
    );

    if (!dataChar) {
      console.warn("[S400] No se encontró característica de datos cifrados");
      return;
    }

    console.log("[S400] Suscrito a datos en", dataChar.uuid);
    dataChar.monitor((error: any, characteristic: any) => {
      if (error) {
        console.warn("[S400] monitor error:", error.message);
        return;
      }
      if (!characteristic?.value) return;

      const ciphertext = bytesFromBase64(characteristic.value);
      console.log("[S400] Frame cifrado recibido:", ciphertext.length, "bytes");

      // Descifrar con AES-CCM
      const plaintext = decryptAesCcm(devKey, devIv, counter, ciphertext);
      counter++;

      if (!plaintext) {
        console.warn("[S400] No se pudo descifrar el frame");
        return;
      }

      console.log("[S400] Frame descifrado:", plaintext.length, "bytes");

      // Intentar parsear como CSV (final) o como binario (live)
      const asString = bytesToString(plaintext);
      if (asString.includes(",") && !asString.includes("\u0000")) {
        try {
          const event = parseFinalFrame(asString);
          console.log("[S400] Final frame:", event.weightKg, "kg, fat:", event.fatPct, "%");
          onEvent(event);
        } catch (e) {
          console.warn("[S400] Error parseando final frame:", e);
        }
      } else {
        try {
          const event = parseLiveFrame(plaintext);
          console.log("[S400] Live frame:", event.weightKg, "kg, stable:", event.stable);
          onEvent(event);
        } catch (e) {
          console.warn("[S400] Error parseando live frame:", e);
        }
      }
    });
  };

  setupSubscription();

  return () => {
    // Cleanup: las suscripciones se limpian al desconectar
  };
}

export async function disconnect(conn: S400Connection): Promise<void> {
  try {
    if (conn.isConnected) await conn.device.cancelConnection();
  } catch (err) {
    console.warn("[S400] disconnect error:", err);
  }
  conn.isConnected = false;
}

// --- Helpers base64 <-> Uint8Array ---
function base64FromBytes(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function bytesFromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function bytesToString(bytes: Uint8Array): string {
  let str = "";
  for (let i = 0; i < bytes.length; i++) str += String.fromCharCode(bytes[i]);
  return str;
}
