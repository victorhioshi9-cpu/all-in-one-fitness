/**
 * s400Listener.ts - Escucha pasiva de los anuncios de la S400 (sin conectarse).
 * Usa react-native-ble-plx. Notas:
 *  - Se escanea SIN filtro de servicio: la S400 emite MiBeacon como "service data"
 *    (no en la lista de servicios anunciados), y un filtro por UUID no lo vería.
 *  - allowDuplicates: la báscula repite el mismo paquete varias veces.
 *  - No hay reinicios del escaneo: Android limita a 5 arranques cada 30 s.
 */
import { BleManager, ScanMode, BleErrorCode, type BleError } from "react-native-ble-plx";
import { ScaleFrameProcessor, type ScaleEvent } from "./miBeacon";

export interface ListenerOptions { key: Uint8Array; mac?: string | null; timeoutMs?: number }
export interface ListenerHandle { stop: () => void }

/** Mensaje en español para un error de escaneo. */
export function bleErrorMessage(e: BleError): string {
  switch (e.errorCode) {
    case BleErrorCode.BluetoothPoweredOff: return "El Bluetooth está apagado. Actívalo e inténtalo de nuevo.";
    case BleErrorCode.BluetoothUnauthorized: return "Falta el permiso de Bluetooth/Dispositivos cercanos para esta app.";
    case BleErrorCode.LocationServicesDisabled: return "Activa la ubicación del teléfono: Android la exige para buscar dispositivos Bluetooth.";
    case BleErrorCode.ScanStartFailed: return "No se pudo iniciar la búsqueda Bluetooth. Apaga y enciende el Bluetooth e inténtalo otra vez.";
    default: return `Error de Bluetooth: ${e.message}`;
  }
}

const XIAOMI_UUID_PART = "fe95";

export function startS400Listener(
  manager: BleManager,
  opts: ListenerOptions,
  onEvent: (e: ScaleEvent) => void,
  onError: (message: string) => void,
  onTimeout?: () => void
): ListenerHandle {
  const proc = new ScaleFrameProcessor(opts.key, opts.mac);
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (timer) clearTimeout(timer);
    try { manager.stopDeviceScan(); } catch { /* ignorar */ }
  };

  manager.startDeviceScan(null, { allowDuplicates: true, scanMode: ScanMode.LowLatency }, (error, device) => {
    if (stopped) return;
    if (error) { stop(); onError(bleErrorMessage(error)); return; }
    const sd = device?.serviceData;
    if (!device || !sd) return;
    const uuid = Object.keys(sd).find((u) => u.toLowerCase().includes(XIAOMI_UUID_PART));
    if (!uuid) return;
    for (const ev of proc.process(device.id, sd[uuid])) onEvent(ev);
  });

  timer = setTimeout(() => { if (!stopped) { stop(); onTimeout?.(); } }, opts.timeoutMs ?? 120000);
  return { stop };
}
