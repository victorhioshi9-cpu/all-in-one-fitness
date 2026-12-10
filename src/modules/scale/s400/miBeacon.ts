/**
 * miBeacon.ts - Lectura de la báscula Xiaomi S400 por ANUNCIOS Bluetooth (v0.11.3).
 * ----------------------------------------------------------------------------
 * La S400 NO se lee conectándose por GATT. Cada pesaje se emite en paquetes
 * MiBeacon v5 cifrados (24 bytes, servicio 0xFE95) que se descifran con la
 * "bindkey" de 32 caracteres hex (el BLE KEY de la nube de Xiaomi). Aquí:
 *   - AES-128 + CCM (nonce de 12 bytes, tag de 4, AAD 0x11), probado contra Node.
 *   - Cabecera del paquete y carga útil (objeto 0x6E16: peso, pulso, impedancia).
 *   - ScaleFrameProcessor: recibe cada anuncio, lo descifra, quita duplicados y
 *     junta los dos paquetes del pesaje (impedancia baja + alta).
 * Puro: sin Bluetooth ni React, para poder probarlo en el ordenador.
 *
 * Formato (según la documentación de ESPHome xiaomi_body_scale):
 *   [0-1] frame control · [2-3] tipo de dispositivo (LE) · [4] contador de trama
 *   [5-16] carga cifrada (12 B) · [17-19] contador extendido · [20-23] MIC (4 B)
 *   Nonce = MAC(6) + [2..4] + [17..19].  Carga: id objeto LE (2) + largo (1) + datos.
 *   0x6E16 (9 B): [0] perfil · [1-4] u32 LE: bits 0-10 peso×10, 11-17 pulso−50,
 *   18-31 impedancia×10 · [5-8] hora.  Paquete 1: peso+pulso+Z(50 kHz); 2: Z(250 kHz).
 */

// ---------------------------------------------------------------------------
// AES-128 (solo cifrar un bloque; CCM no necesita descifrar)
// ---------------------------------------------------------------------------
const SBOX = new Uint8Array(256);
(function initSbox() {
  const rotl8 = (x: number, s: number) => ((x << s) | (x >> (8 - s))) & 0xff;
  let p = 1, q = 1;
  do {
    p = (p ^ ((p << 1) & 0xff) ^ (p & 0x80 ? 0x1b : 0)) & 0xff;      // p *= 3
    q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 0xff;                  // q /= 3
    if (q & 0x80) q ^= 0x09;
    SBOX[p] = (q ^ rotl8(q, 1) ^ rotl8(q, 2) ^ rotl8(q, 3) ^ rotl8(q, 4) ^ 0x63) & 0xff;
  } while (p !== 1);
  SBOX[0] = 0x63;
})();

const xtime = (x: number) => ((x << 1) ^ (x & 0x80 ? 0x1b : 0)) & 0xff;

function expandKey(key: Uint8Array): Uint8Array {
  const rk = new Uint8Array(176);
  rk.set(key);
  let rcon = 1;
  for (let i = 16; i < 176; i += 4) {
    let t0 = rk[i - 4], t1 = rk[i - 3], t2 = rk[i - 2], t3 = rk[i - 1];
    if (i % 16 === 0) {
      const a = t0;
      t0 = SBOX[t1] ^ rcon; t1 = SBOX[t2]; t2 = SBOX[t3]; t3 = SBOX[a];
      rcon = xtime(rcon);
    }
    rk[i] = rk[i - 16] ^ t0; rk[i + 1] = rk[i - 15] ^ t1; rk[i + 2] = rk[i - 14] ^ t2; rk[i + 3] = rk[i - 13] ^ t3;
  }
  return rk;
}

function encryptBlock(rk: Uint8Array, input: Uint8Array): Uint8Array {
  const s = new Uint8Array(16);
  for (let i = 0; i < 16; i++) s[i] = input[i] ^ rk[i];
  const t = new Uint8Array(16);
  for (let round = 1; round <= 10; round++) {
    for (let i = 0; i < 16; i++) s[i] = SBOX[s[i]];                    // SubBytes
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) t[r + 4 * c] = s[r + 4 * ((c + r) & 3)];   // ShiftRows
    if (round < 10) {                                                  // MixColumns
      for (let c = 0; c < 4; c++) {
        const a0 = t[4 * c], a1 = t[4 * c + 1], a2 = t[4 * c + 2], a3 = t[4 * c + 3];
        s[4 * c] = xtime(a0) ^ (xtime(a1) ^ a1) ^ a2 ^ a3;
        s[4 * c + 1] = a0 ^ xtime(a1) ^ (xtime(a2) ^ a2) ^ a3;
        s[4 * c + 2] = a0 ^ a1 ^ xtime(a2) ^ (xtime(a3) ^ a3);
        s[4 * c + 3] = (xtime(a0) ^ a0) ^ a1 ^ a2 ^ xtime(a3);
      }
    } else for (let i = 0; i < 16; i++) s[i] = t[i];
    for (let i = 0; i < 16; i++) s[i] ^= rk[round * 16 + i];            // AddRoundKey
  }
  return s;
}

/** Cifrado de un bloque AES-128 (expuesto para pruebas). */
export function aes128EncryptBlock(key: Uint8Array, block: Uint8Array): Uint8Array {
  return encryptBlock(expandKey(key), block);
}

// ---------------------------------------------------------------------------
// AES-CCM (RFC 3610): nonce 12 B (L=3), tag M=4 B
// ---------------------------------------------------------------------------
/** Descifra y VERIFICA el MIC. Devuelve null si la autenticación falla (clave/MAC incorrectos). */
export function ccmDecrypt(
  key: Uint8Array, nonce: Uint8Array, cipher: Uint8Array, mic: Uint8Array, aad: Uint8Array
): Uint8Array | null {
  if (key.length !== 16 || nonce.length !== 12 || mic.length !== 4) return null;
  const rk = expandKey(key);
  const ctr = (i: number) => {
    const a = new Uint8Array(16);
    a[0] = 2;                                  // flags: L-1
    a.set(nonce, 1);
    a[13] = (i >> 16) & 0xff; a[14] = (i >> 8) & 0xff; a[15] = i & 0xff;
    return encryptBlock(rk, a);
  };
  // 1) CTR: descifrar
  const plain = new Uint8Array(cipher.length);
  for (let off = 0, i = 1; off < cipher.length; off += 16, i++) {
    const ks = ctr(i);
    for (let j = 0; j < 16 && off + j < cipher.length; j++) plain[off + j] = cipher[off + j] ^ ks[j];
  }
  const s0 = ctr(0);
  const tagExpected = new Uint8Array(4);
  for (let j = 0; j < 4; j++) tagExpected[j] = mic[j] ^ s0[j];
  // 2) CBC-MAC sobre B0 | AAD | mensaje
  const blocks: Uint8Array[] = [];
  const b0 = new Uint8Array(16);
  b0[0] = (aad.length > 0 ? 0x40 : 0) | (((4 - 2) / 2) << 3) | 2;
  b0.set(nonce, 1);
  b0[13] = (plain.length >> 16) & 0xff; b0[14] = (plain.length >> 8) & 0xff; b0[15] = plain.length & 0xff;
  blocks.push(b0);
  if (aad.length > 0) {
    const a = new Uint8Array(Math.ceil((2 + aad.length) / 16) * 16);
    a[0] = (aad.length >> 8) & 0xff; a[1] = aad.length & 0xff; a.set(aad, 2);
    for (let o = 0; o < a.length; o += 16) blocks.push(a.slice(o, o + 16));
  }
  for (let o = 0; o < plain.length; o += 16) {
    const m = new Uint8Array(16); m.set(plain.slice(o, o + 16)); blocks.push(m);
  }
  let x: Uint8Array = new Uint8Array(16);
  for (const b of blocks) { for (let i = 0; i < 16; i++) x[i] ^= b[i]; x = encryptBlock(rk, x); }
  let diff = 0;
  for (let j = 0; j < 4; j++) diff |= x[j] ^ tagExpected[j];
  return diff === 0 ? plain : null;
}

// ---------------------------------------------------------------------------
// Utilidades: clave, MAC, base64
// ---------------------------------------------------------------------------
export type KeyCheck =
  | { ok: true; key: Uint8Array }
  | { ok: false; reason: "empty" | "token24" | "length" | "notHex"; message: string };

/** Valida la bindkey (BLE KEY): 32 caracteres hexadecimales. */
export function parseBindKey(input: string): KeyCheck {
  const s = (input ?? "").trim().replace(/^0x/i, "").replace(/[\s:-]/g, "").toLowerCase();
  if (!s) return { ok: false, reason: "empty", message: "Pega la clave BLE KEY de tu báscula." };
  if (!/^[0-9a-f]+$/.test(s)) return { ok: false, reason: "notHex", message: "La clave solo puede tener números y letras de la A a la F." };
  if (s.length === 24)
    return { ok: false, reason: "token24", message: "Esa es la clave TOKEN (24 caracteres). Para la S400 hace falta el BLE KEY, que tiene 32 caracteres." };
  if (s.length !== 32)
    return { ok: false, reason: "length", message: `La clave debe tener 32 caracteres y esta tiene ${s.length}.` };
  const key = new Uint8Array(16);
  for (let i = 0; i < 16; i++) key[i] = parseInt(s.substr(i * 2, 2), 16);
  return { ok: true, key };
}

/** "e8:4a:54:85:c5:5d" → "E8:4A:54:85:C5:5D"; null si no es una MAC. */
export function normalizeMac(input: string | null | undefined): string | null {
  const h = (input ?? "").replace(/[^0-9a-fA-F]/g, "").toUpperCase();
  if (h.length !== 12) return null;
  return h.match(/.{2}/g)!.join(":");
}
const macBytes = (mac: string) => Uint8Array.from(mac.split(":").map((h) => parseInt(h, 16)));

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
export function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, "");
  const out: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const a = B64.indexOf(clean[i]), b = B64.indexOf(clean[i + 1]);
    const c = i + 2 < clean.length ? B64.indexOf(clean[i + 2]) : -1;
    const d = i + 3 < clean.length ? B64.indexOf(clean[i + 3]) : -1;
    out.push((a << 2) | (b >> 4));
    if (c >= 0) out.push(((b & 15) << 4) | (c >> 2));
    if (d >= 0) out.push(((c & 3) << 6) | d);
  }
  return Uint8Array.from(out);
}

// ---------------------------------------------------------------------------
// Cabecera y carga útil
// ---------------------------------------------------------------------------
/** Tipos de dispositivo que se anuncian como báscula S400 (ESPHome xiaomi_body_scale). */
export const S400_DEVICE_TYPES = [0x3bd5, 0x30d9, 0x48cf, 0x4b05];

export interface FrameHeader { deviceType: number; counter: number; encrypted: boolean; hasMac: boolean; version: number; length: number }

export function parseHeader(b: Uint8Array): FrameHeader | null {
  if (b.length < 5) return null;
  return {
    deviceType: b[2] | (b[3] << 8), counter: b[4], encrypted: (b[0] & 0x08) !== 0,
    hasMac: (b[0] & 0x10) !== 0, version: b[1] >> 4, length: b.length
  };
}

/** Descifra un anuncio. Prueba la MAC en los dos órdenes y acepta el que autentica. */
export function decryptFrame(b: Uint8Array, mac: string, key: Uint8Array): Uint8Array | null {
  const h = parseHeader(b);
  if (!h || !h.encrypted || h.version < 4 || b.length < 5 + 1 + 7) return null;
  const start = h.hasMac ? 11 : 5;
  if (b.length < start + 7 + 1) return null;
  const cipher = b.slice(start, b.length - 7), ext = b.slice(b.length - 7, b.length - 4), mic = b.slice(b.length - 4);
  const display = macBytes(mac), reversed = Uint8Array.from(display).reverse();
  const candidates = h.hasMac ? [b.slice(5, 11)] : [reversed, display];
  for (const m of candidates) {
    const nonce = new Uint8Array(12);
    nonce.set(m, 0); nonce[6] = b[2]; nonce[7] = b[3]; nonce[8] = b[4]; nonce.set(ext, 9);
    const plain = ccmDecrypt(key, nonce, cipher, mic, Uint8Array.of(0x11));
    if (plain) return plain;
  }
  return null;
}

export interface S400Packet {
  objectId: number;
  kind: "weight" | "impedanceHigh" | "unknown";
  profileId: number | null;
  weightKg: number | null;
  heartRate: number | null;
  impedanceOhm: number | null;
}

export function parsePayload(plain: Uint8Array): S400Packet | null {
  if (plain.length < 3) return null;
  const objectId = plain[0] | (plain[1] << 8), len = plain[2];
  const d = plain.slice(3, 3 + len);
  if (objectId !== 0x6e16 || d.length < 5) {
    return { objectId, kind: "unknown", profileId: null, weightKg: null, heartRate: null, impedanceOhm: null };
  }
  const v = (d[1] | (d[2] << 8) | (d[3] << 16) | (d[4] << 24)) >>> 0;
  const wRaw = v & 0x7ff, hrRaw = (v >>> 11) & 0x7f, zRaw = v >>> 18;
  return {
    objectId, kind: wRaw > 0 ? "weight" : zRaw > 0 ? "impedanceHigh" : "unknown", profileId: d[0],
    weightKg: wRaw > 0 ? wRaw / 10 : null,
    heartRate: hrRaw === 0 || hrRaw === 0x7f ? null : hrRaw + 50,
    impedanceOhm: zRaw > 0 ? zRaw / 10 : null
  };
}

// ---------------------------------------------------------------------------
// Procesador de anuncios
// ---------------------------------------------------------------------------
export interface ScaleReading {
  weightKg: number | null; heartRate: number | null;
  impedanceLow: number | null; impedanceHigh: number | null; profileId: number | null; at: number;
}
export type ScaleEvent =
  | { type: "seen"; id: string; deviceType: number; encrypted: boolean; length: number; hex: string }
  | { type: "found"; mac: string }
  | { type: "authFailed"; id: string; failures: number }
  | { type: "packet"; packet: S400Packet; reading: ScaleReading; complete: boolean };

const emptyReading = (at: number): ScaleReading => ({ weightKg: null, heartRate: null, impedanceLow: null, impedanceHigh: null, profileId: null, at });

export class ScaleFrameProcessor {
  private seen = new Set<string>();
  private failures = new Map<string, number>();
  private reading: ScaleReading = emptyReading(0);
  private lockedMac: string | null;
  private fixedMac: string | null;

  /** `mac` opcional: si no se indica, la clave identifica sola a tu báscula (el MIC solo autentica con la clave correcta). */
  constructor(private key: Uint8Array, mac?: string | null) {
    this.fixedMac = normalizeMac(mac ?? "");
    this.lockedMac = this.fixedMac;
  }
  get mac(): string | null { return this.lockedMac; }

  process(deviceId: string, serviceDataB64: string, now: number = Date.now()): ScaleEvent[] {
    const out: ScaleEvent[] = [];
    const id = normalizeMac(deviceId);
    if (!id) return out;
    const b = base64ToBytes(serviceDataB64);
    const h = parseHeader(b);
    if (!h) return out;
    if (this.lockedMac && id !== this.lockedMac) return out;
    out.push({ type: "seen", id, deviceType: h.deviceType, encrypted: h.encrypted, length: b.length, hex: Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("") });
    if (!h.encrypted) return out;

    const dedupe = `${id}:${h.counter}:${b[b.length - 5]}${b[b.length - 6]}`;
    if (this.seen.has(dedupe)) return out;
    if (this.seen.size > 300) this.seen.clear();
    this.seen.add(dedupe);

    const plain = decryptFrame(b, id, this.key);
    if (!plain) {
      // Solo avisamos de fallos si es de la báscula esperada (tipo S400 o MAC fijada)
      if (this.fixedMac === id || S400_DEVICE_TYPES.includes(h.deviceType)) {
        const n = (this.failures.get(id) ?? 0) + 1;
        this.failures.set(id, n);
        out.push({ type: "authFailed", id, failures: n });
      }
      return out;
    }
    if (!this.lockedMac) { this.lockedMac = id; out.push({ type: "found", mac: id }); }
    const p = parsePayload(plain);
    if (!p || p.kind === "unknown") return out;

    if (p.kind === "weight") {
      // Un pesaje nuevo (o el mismo tras 60 s) reinicia la lectura
      if (this.reading.weightKg !== null && (now - this.reading.at > 60000 || this.reading.impedanceHigh !== null)) this.reading = emptyReading(now);
      this.reading = { ...this.reading, weightKg: p.weightKg, heartRate: p.heartRate, impedanceLow: p.impedanceOhm, profileId: p.profileId, at: now };
    } else {
      this.reading = { ...this.reading, impedanceHigh: p.impedanceOhm, at: now };
    }
    out.push({ type: "packet", packet: p, reading: { ...this.reading }, complete: this.reading.weightKg !== null && this.reading.impedanceLow !== null });
    return out;
  }
}
