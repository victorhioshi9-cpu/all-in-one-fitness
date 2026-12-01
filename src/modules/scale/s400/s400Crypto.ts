/**
 * s400Crypto.ts
 * ----------------------------------------------------------------------------
 * Funciones criptográficas para el handshake de la Xiaomi Scale S400.
 * Usa react-native-quick-crypto (Node crypto en RN):
 *   - HKDF-SHA256: deriva claves del token BLE
 *   - AES-CCM: descifra frames de datos
 *   - HMAC-SHA256: verificación del handshake
 *   - randomBytes: nonces aleatorios
 */

import crypto from "react-native-quick-crypto";
// @ts-ignore - Buffer polyfill de react-native-quick-crypto
const { Buffer } = require("buffer/");

export function randomBytes(n: number): Uint8Array {
  const buf = crypto.randomBytes(n);
  return new Uint8Array(buf);
}

export function hkdfSha256(
  ikm: Uint8Array, salt: Uint8Array, info: string, length: number
): Uint8Array {
  const prk = crypto.createHmac("sha256", Buffer.from(salt))
    .update(Buffer.from(ikm)).digest();
  const infoBytes = Buffer.from(info, "utf-8");
  let okm = Buffer.alloc(0);
  let t = Buffer.alloc(0);
  let counter = 1;
  while (okm.length < length) {
    const hmac = crypto.createHmac("sha256", prk);
    hmac.update(t); hmac.update(infoBytes); hmac.update(Buffer.from([counter]));
    t = hmac.digest();
    okm = Buffer.concat([okm, t]);
    counter++;
  }
  return new Uint8Array(okm.subarray(0, length));
}

export function deriveKeys(
  token: Uint8Array, appRand: Uint8Array, devRand: Uint8Array
): { devKey: Uint8Array; appKey: Uint8Array; devIv: Uint8Array; appIv: Uint8Array } {
  const salt = new Uint8Array(32);
  salt.set(appRand, 0);
  salt.set(devRand, 16);
  const okm = hkdfSha256(token, salt, "mible-login-info", 64);
  return {
    devKey: okm.subarray(0, 16),
    appKey: okm.subarray(16, 32),
    devIv: okm.subarray(32, 48),
    appIv: okm.subarray(48, 64)
  };
}

export function hmacSha256(key: Uint8Array, data: Uint8Array): Uint8Array {
  const hmac = crypto.createHmac("sha256", Buffer.from(key))
    .update(Buffer.from(data)).digest();
  return new Uint8Array(hmac);
}

export function decryptAesCcm(
  key: Uint8Array, iv: Uint8Array, counter: number, ciphertext: Uint8Array
): Uint8Array | null {
  try {
    const nonce = new Uint8Array(12);
    nonce.set(iv.subarray(0, 8), 0);
    nonce[8] = (counter >> 24) & 0xff;
    nonce[9] = (counter >> 16) & 0xff;
    nonce[10] = (counter >> 8) & 0xff;
    nonce[11] = counter & 0xff;

    const tagLen = 16;
    if (ciphertext.length < tagLen) return null;
    const encrypted = ciphertext.subarray(0, ciphertext.length - tagLen);
    const tag = ciphertext.subarray(ciphertext.length - tagLen);

    const decipher = crypto.createDecipheriv(
      "aes-128-ccm", Buffer.from(key), Buffer.from(nonce), { authTagLength: tagLen }
    );
    decipher.setAuthTag(Buffer.from(tag));
    const plaintext = Buffer.concat([decipher.update(Buffer.from(encrypted)), decipher.final()]);
    return new Uint8Array(plaintext);
  } catch (err) {
    console.warn("[S400Crypto] decrypt failed:", err);
    return null;
  }
}

export function encryptAesCcm(
  key: Uint8Array, iv: Uint8Array, counter: number, plaintext: Uint8Array
): Uint8Array | null {
  try {
    const nonce = new Uint8Array(12);
    nonce.set(iv.subarray(0, 8), 0);
    nonce[8] = (counter >> 24) & 0xff;
    nonce[9] = (counter >> 16) & 0xff;
    nonce[10] = (counter >> 8) & 0xff;
    nonce[11] = counter & 0xff;

    const cipher = crypto.createCipheriv(
      "aes-128-ccm", Buffer.from(key), Buffer.from(nonce), { authTagLength: 16 }
    );
    const encrypted = Buffer.concat([cipher.update(Buffer.from(plaintext)), cipher.final()]);
    const tag = cipher.getAuthTag();
    return new Uint8Array(Buffer.concat([encrypted, tag]));
  } catch (err) {
    console.warn("[S400Crypto] encrypt failed:", err);
    return null;
  }
}

export function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substr(i, 2), 16);
  }
  return bytes;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("");
}
