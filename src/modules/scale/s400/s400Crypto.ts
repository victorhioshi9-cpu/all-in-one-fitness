/**
 * s400Crypto.ts
 * ----------------------------------------------------------------------------
 * Funciones criptográficas para el handshake de la Xiaomi Scale S400.
 * Implementación en JavaScript puro (sin módulos nativos), para no depender de
 * react-native-quick-crypto / Nitro (incompatibles con RN 0.74):
 *   - SHA-256 + HMAC-SHA256
 *   - HKDF-SHA256: deriva claves del token BLE
 *   - AES-128-CCM: descifra/cifra frames de datos (tag de 16 bytes, sin AAD)
 *   - randomBytes: nonces aleatorios (expo-crypto, con fallback)
 */

// ---------------------------------------------------------------------------
// SHA-256
// ---------------------------------------------------------------------------
const K256 = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

export function sha256(data: Uint8Array): Uint8Array {
  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ]);
  const bitLen = data.length * 8;
  const padLen = ((data.length + 9 + 63) >> 6) << 6;
  const msg = new Uint8Array(padLen);
  msg.set(data);
  msg[data.length] = 0x80;
  const view = new DataView(msg.buffer);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(padLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  for (let off = 0; off < padLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K256[i] + w[i]) | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0;
      d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
    h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
  }
  const out = new Uint8Array(32);
  const ov = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) ov.setUint32(i * 4, h[i], false);
  return out;
}

// ---------------------------------------------------------------------------
// Utilidades de bytes
// ---------------------------------------------------------------------------
function concat(...parts: Uint8Array[]): Uint8Array {
  let len = 0;
  for (const p of parts) len += p.length;
  const out = new Uint8Array(len);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}

function utf8(str: string): Uint8Array {
  // Los strings usados (info de HKDF) son ASCII; se cubre UTF-8 general igualmente.
  const out: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
      const c2 = str.charCodeAt(i + 1);
      if (c2 >= 0xdc00 && c2 <= 0xdfff) {
        c = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
        i++;
      }
    }
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return new Uint8Array(out);
}

// ---------------------------------------------------------------------------
// HMAC-SHA256 / HKDF
// ---------------------------------------------------------------------------
export function hmacSha256(key: Uint8Array, data: Uint8Array): Uint8Array {
  const block = 64;
  let k = key.length > block ? sha256(key) : key;
  const kp = new Uint8Array(block);
  kp.set(k);
  const ipad = new Uint8Array(block);
  const opad = new Uint8Array(block);
  for (let i = 0; i < block; i++) { ipad[i] = kp[i] ^ 0x36; opad[i] = kp[i] ^ 0x5c; }
  return sha256(concat(opad, sha256(concat(ipad, data))));
}

export function hkdfSha256(
  ikm: Uint8Array, salt: Uint8Array, info: string, length: number
): Uint8Array {
  const prk = hmacSha256(salt, ikm);
  const infoBytes = utf8(info);
  const out = new Uint8Array(length);
  let t: Uint8Array = new Uint8Array(0);
  let pos = 0;
  let counter = 1;
  while (pos < length) {
    t = hmacSha256(prk, concat(t, infoBytes, new Uint8Array([counter])));
    const n = Math.min(t.length, length - pos);
    out.set(t.subarray(0, n), pos);
    pos += n;
    counter++;
  }
  return out;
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

// ---------------------------------------------------------------------------
// AES-128 (solo cifrado de bloque; CCM no necesita el descifrado)
// ---------------------------------------------------------------------------
const SBOX = new Uint8Array(256);
(function initSbox() {
  // Genera la S-box a partir del inverso multiplicativo en GF(2^8) + afín.
  let p = 1, q = 1;
  do {
    p = p ^ ((p << 1) & 0xff) ^ (p & 0x80 ? 0x1b : 0);
    q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 0xff;
    if (q & 0x80) q ^= 0x09;
    const rot = (x: number, n: number) => ((x << n) | (x >> (8 - n))) & 0xff;
    SBOX[p] = (q ^ rot(q, 1) ^ rot(q, 2) ^ rot(q, 3) ^ rot(q, 4) ^ 0x63) & 0xff;
  } while (p !== 1);
  SBOX[0] = 0x63;
})();

function xtime(x: number): number {
  return ((x << 1) ^ (x & 0x80 ? 0x1b : 0)) & 0xff;
}

function expandKey128(key: Uint8Array): Uint8Array {
  if (key.length !== 16) throw new Error("AES-128 requiere clave de 16 bytes");
  const w = new Uint8Array(176);
  w.set(key);
  let rcon = 1;
  for (let i = 16; i < 176; i += 4) {
    let t0 = w[i - 4], t1 = w[i - 3], t2 = w[i - 2], t3 = w[i - 1];
    if (i % 16 === 0) {
      const tmp = t0;
      t0 = SBOX[t1] ^ rcon; t1 = SBOX[t2]; t2 = SBOX[t3]; t3 = SBOX[tmp];
      rcon = xtime(rcon);
    }
    w[i] = w[i - 16] ^ t0; w[i + 1] = w[i - 15] ^ t1;
    w[i + 2] = w[i - 14] ^ t2; w[i + 3] = w[i - 13] ^ t3;
  }
  return w;
}

function encryptBlock(rk: Uint8Array, input: Uint8Array): Uint8Array {
  const s = new Uint8Array(16);
  for (let i = 0; i < 16; i++) s[i] = input[i] ^ rk[i];
  const t = new Uint8Array(16);
  for (let round = 1; round <= 10; round++) {
    // SubBytes + ShiftRows
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        t[c * 4 + r] = SBOX[s[((c + r) % 4) * 4 + r]];
      }
    }
    if (round < 10) {
      // MixColumns
      for (let c = 0; c < 4; c++) {
        const a0 = t[c * 4], a1 = t[c * 4 + 1], a2 = t[c * 4 + 2], a3 = t[c * 4 + 3];
        const all = a0 ^ a1 ^ a2 ^ a3;
        s[c * 4]     = a0 ^ all ^ xtime(a0 ^ a1);
        s[c * 4 + 1] = a1 ^ all ^ xtime(a1 ^ a2);
        s[c * 4 + 2] = a2 ^ all ^ xtime(a2 ^ a3);
        s[c * 4 + 3] = a3 ^ all ^ xtime(a3 ^ a0);
      }
    } else {
      s.set(t);
    }
    // AddRoundKey
    for (let i = 0; i < 16; i++) s[i] ^= rk[round * 16 + i];
  }
  return s;
}

// ---------------------------------------------------------------------------
// AES-128-CCM (RFC 3610) con nonce de 12 bytes (L=3), tag de 16 bytes, sin AAD
// ---------------------------------------------------------------------------
const CCM_TAG_LEN = 16;
const CCM_NONCE_LEN = 12;
const CCM_L = 15 - CCM_NONCE_LEN; // 3

function ccmCounterBlock(nonce: Uint8Array, i: number): Uint8Array {
  const a = new Uint8Array(16);
  a[0] = CCM_L - 1;
  a.set(nonce, 1);
  a[13] = (i >>> 16) & 0xff;
  a[14] = (i >>> 8) & 0xff;
  a[15] = i & 0xff;
  return a;
}

function ccmCtr(rk: Uint8Array, nonce: Uint8Array, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length);
  for (let off = 0, i = 1; off < data.length; off += 16, i++) {
    const ks = encryptBlock(rk, ccmCounterBlock(nonce, i));
    const n = Math.min(16, data.length - off);
    for (let j = 0; j < n; j++) out[off + j] = data[off + j] ^ ks[j];
  }
  return out;
}

function ccmTag(rk: Uint8Array, nonce: Uint8Array, plaintext: Uint8Array): Uint8Array {
  const len = plaintext.length;
  if (len >= 1 << 24) throw new Error("Mensaje demasiado largo para CCM L=3");
  const b0 = new Uint8Array(16);
  b0[0] = (((CCM_TAG_LEN - 2) / 2) << 3) | (CCM_L - 1); // sin AAD
  b0.set(nonce, 1);
  b0[13] = (len >>> 16) & 0xff;
  b0[14] = (len >>> 8) & 0xff;
  b0[15] = len & 0xff;
  let x = encryptBlock(rk, b0);
  for (let off = 0; off < len; off += 16) {
    const blk = new Uint8Array(16);
    blk.set(plaintext.subarray(off, Math.min(off + 16, len)));
    for (let j = 0; j < 16; j++) blk[j] ^= x[j];
    x = encryptBlock(rk, blk);
  }
  const s0 = encryptBlock(rk, ccmCounterBlock(nonce, 0));
  const tag = new Uint8Array(CCM_TAG_LEN);
  for (let j = 0; j < CCM_TAG_LEN; j++) tag[j] = x[j] ^ s0[j];
  return tag;
}

function buildNonce(iv: Uint8Array, counter: number): Uint8Array {
  const nonce = new Uint8Array(CCM_NONCE_LEN);
  nonce.set(iv.subarray(0, 8), 0);
  nonce[8] = (counter >> 24) & 0xff;
  nonce[9] = (counter >> 16) & 0xff;
  nonce[10] = (counter >> 8) & 0xff;
  nonce[11] = counter & 0xff;
  return nonce;
}

export function decryptAesCcm(
  key: Uint8Array, iv: Uint8Array, counter: number, ciphertext: Uint8Array
): Uint8Array | null {
  try {
    if (ciphertext.length < CCM_TAG_LEN) return null;
    const nonce = buildNonce(iv, counter);
    const encrypted = ciphertext.subarray(0, ciphertext.length - CCM_TAG_LEN);
    const tag = ciphertext.subarray(ciphertext.length - CCM_TAG_LEN);
    const rk = expandKey128(key);
    const plaintext = ccmCtr(rk, nonce, encrypted);
    const expected = ccmTag(rk, nonce, plaintext);
    let diff = 0;
    for (let i = 0; i < CCM_TAG_LEN; i++) diff |= expected[i] ^ tag[i];
    if (diff !== 0) {
      console.warn("[S400Crypto] decrypt failed: tag inválido");
      return null;
    }
    return plaintext;
  } catch (err) {
    console.warn("[S400Crypto] decrypt failed:", err);
    return null;
  }
}

export function encryptAesCcm(
  key: Uint8Array, iv: Uint8Array, counter: number, plaintext: Uint8Array
): Uint8Array | null {
  try {
    const nonce = buildNonce(iv, counter);
    const rk = expandKey128(key);
    const tag = ccmTag(rk, nonce, plaintext);
    const encrypted = ccmCtr(rk, nonce, plaintext);
    return concat(encrypted, tag);
  } catch (err) {
    console.warn("[S400Crypto] encrypt failed:", err);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Aleatoriedad
// ---------------------------------------------------------------------------
export function randomBytes(n: number): Uint8Array {
  const out = new Uint8Array(n);
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const ExpoCrypto = require("expo-crypto");
    const r: Uint8Array = ExpoCrypto.getRandomBytes(n);
    out.set(r);
    return out;
  } catch {
    // fallback (menos fuerte, pero sirve de reto/nonce de handshake)
    const g: any = (globalThis as any).crypto;
    if (g?.getRandomValues) {
      g.getRandomValues(out);
    } else {
      for (let i = 0; i < n; i++) out[i] = Math.floor(Math.random() * 256);
    }
    return out;
  }
}

// ---------------------------------------------------------------------------
// Helpers hex
// ---------------------------------------------------------------------------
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
