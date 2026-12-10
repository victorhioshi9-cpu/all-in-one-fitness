/**
 * testS400.ts - Pruebas del lector de la báscula Xiaomi S400 (sin teléfono ni Bluetooth).
 *   npx tsx scripts/testS400.ts
 * Genera paquetes MiBeacon cifrados con la criptografía de Node (AES-128-CCM) y comprueba que
 * miBeacon.ts los descifra y interpreta, además de las estimaciones de bodyEstimate.ts.
 * LIMITE: valida el formato según la documentación de ESPHome, no con un paquete real de tu báscula.
 */
import * as crypto from "crypto";
import { aes128EncryptBlock, ccmDecrypt, parseBindKey, normalizeMac, base64ToBytes, parseHeader, decryptFrame, parsePayload, ScaleFrameProcessor } from "../src/modules/scale/s400/miBeacon";
let f = 0; const ok = (c: boolean, m: string) => { if (!c) f++; console.log(c ? "OK  " : "FALLO", m); };
const rb = (n: number) => Uint8Array.from(crypto.randomBytes(n));
const hex = (u: Uint8Array) => Buffer.from(u).toString("hex");

// 1) AES-128 vs Node (ECB sin relleno)
let aesOk = true;
for (let i = 0; i < 300; i++) {
  const k = rb(16), b = rb(16);
  const c = crypto.createCipheriv("aes-128-ecb", k, null); c.setAutoPadding(false);
  const ref = Buffer.concat([c.update(b), c.final()]);
  if (hex(aes128EncryptBlock(k, b)) !== ref.toString("hex")) { aesOk = false; break; }
}
ok(aesOk, "AES-128: 300 bloques aleatorios idénticos a la librería de Node");
const fips = aes128EncryptBlock(Uint8Array.from(Buffer.from("000102030405060708090a0b0c0d0e0f", "hex")), Uint8Array.from(Buffer.from("00112233445566778899aabbccddeeff", "hex")));
ok(hex(fips) === "69c4e0d86a7b0430d8cdb78070b4c55a", "AES-128: vector oficial FIPS-197 (69c4e0d8…)");

// 2) CCM vs Node (nonce 12, tag 4, AAD 0x11)
function ccmEnc(key: Uint8Array, nonce: Uint8Array, pt: Uint8Array) {
  const c = crypto.createCipheriv("aes-128-ccm", key, nonce, { authTagLength: 4 });
  c.setAAD(Buffer.from([0x11]), { plaintextLength: pt.length });
  const ct = Buffer.concat([c.update(pt), c.final()]);
  return { ct: Uint8Array.from(ct), tag: Uint8Array.from(c.getAuthTag()) };
}
let ccmOk = true, tamperOk = true;
for (let len = 1; len <= 40; len++) {
  const k = rb(16), n = rb(12), pt = rb(len), { ct, tag } = ccmEnc(k, n, pt);
  const dec = ccmDecrypt(k, n, ct, tag, Uint8Array.of(0x11));
  if (!dec || hex(dec) !== hex(pt)) ccmOk = false;
  const bad = Uint8Array.from(ct); bad[0] ^= 1;
  if (ccmDecrypt(k, n, bad, tag, Uint8Array.of(0x11)) !== null) tamperOk = false;
  const badTag = Uint8Array.from(tag); badTag[3] ^= 0x80;
  if (ccmDecrypt(k, n, ct, badTag, Uint8Array.of(0x11)) !== null) tamperOk = false;
  if (ccmDecrypt(rb(16), n, ct, tag, Uint8Array.of(0x11)) !== null) tamperOk = false;
}
ok(ccmOk, "CCM: descifra igual que Node para cargas de 1 a 40 bytes");
ok(tamperOk, "CCM: rechaza datos alterados, MIC alterado y clave incorrecta");

// 3) Paquetes S400 completos
const KEY = rb(16), MAC = "E8:4A:54:85:C5:5D", macD = Uint8Array.from(MAC.split(":").map((h) => parseInt(h, 16))), macR = Uint8Array.from(macD).reverse();
function makeFrame(opts: { type?: number; counter: number; ext?: number; payload: Uint8Array; key?: Uint8Array; macOrder?: Uint8Array }) {
  const type = opts.type ?? 0x3bd5, ext = opts.ext ?? opts.counter * 7;
  const head = Uint8Array.of(0x48, 0x59, type & 0xff, type >> 8, opts.counter);
  const extB = Uint8Array.of(ext & 0xff, (ext >> 8) & 0xff, (ext >> 16) & 0xff);
  const nonce = Uint8Array.from([...(opts.macOrder ?? macR), head[2], head[3], head[4], ...extB]);
  const { ct, tag } = ccmEnc(opts.key ?? KEY, nonce, opts.payload);
  return Uint8Array.from([...head, ...ct, ...extB, ...tag]);
}
// carga: 0x16 0x6E, len 9, datos: perfil, u32 (peso, pulso, impedancia), hora
function payload(weightKg: number, hr: number | null, z: number, profile = 1) {
  const v = (Math.round(weightKg * 10) & 0x7ff) | (((hr === null ? 0 : hr - 50) & 0x7f) << 11) | (Math.round(z * 10) << 18);
  const u = v >>> 0;
  return Uint8Array.of(0x16, 0x6e, 0x09, profile, u & 255, (u >>> 8) & 255, (u >>> 16) & 255, (u >>> 24) & 255, 0, 0, 0, 0);
}
const frame1 = makeFrame({ counter: 10, payload: payload(72.4, 63, 512.3) });
ok(frame1.length === 24, "el paquete generado mide 24 bytes (como el real)");
const hd = parseHeader(frame1)!;
ok(hd.encrypted && !hd.hasMac && hd.version === 5 && hd.deviceType === 0x3bd5 && hd.counter === 10, "cabecera: cifrado, sin MAC, versión 5, tipo 0x3BD5");
const pl = decryptFrame(frame1, MAC, KEY);
ok(!!pl, "descifra con la clave y MAC correctas");
const pk = parsePayload(pl!)!;
ok(pk.kind === "weight" && pk.weightKg === 72.4 && pk.heartRate === 63 && pk.impedanceOhm === 512.3 && pk.profileId === 1, `carga: ${pk.weightKg} kg · ${pk.heartRate} lpm · ${pk.impedanceOhm} Ω`);
ok(decryptFrame(frame1, MAC, rb(16)) === null, "clave incorrecta → no descifra");
ok(decryptFrame(frame1, "E8:4A:54:85:C5:5E", KEY) === null, "MAC incorrecta → no descifra");
const frameD = makeFrame({ counter: 11, payload: payload(70, 60, 500), macOrder: macD });
ok(!!decryptFrame(frameD, MAC, KEY), "tolera el orden de MAC alternativo (se autentica con el MIC)");
const pk2 = parsePayload(decryptFrame(makeFrame({ counter: 12, payload: payload(0, null, 480.1) }), MAC, KEY)!)!;
ok(pk2.kind === "impedanceHigh" && pk2.weightKg === null && pk2.impedanceOhm === 480.1, "paquete 2: solo impedancia alta (250 kHz)");
const hrNone = parsePayload(decryptFrame(makeFrame({ counter: 13, payload: payload(80, null, 400) }), MAC, KEY)!)!;
ok(hrNone.heartRate === null && hrNone.weightKg === 80, "sin pulso medido → null");
ok(parsePayload(Uint8Array.of(0x01, 0x02, 0x00))!.kind === "unknown", "objeto desconocido no rompe");
ok(parsePayload(Uint8Array.of(1)) === null, "carga demasiado corta → null");

// 4) Procesador de anuncios
const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64");
const p = new ScaleFrameProcessor(KEY, null);
let ev = p.process("e8:4a:54:85:c5:5d", b64(frame1), 1000);
ok(ev.some((e) => e.type === "found") && p.mac === MAC, "sin MAC configurada: la clave identifica la báscula y fija la MAC");
const pe = ev.find((e) => e.type === "packet") as any;
ok(!!pe && pe.reading.weightKg === 72.4 && pe.complete === true, "primer paquete: lectura completa (peso + impedancia)");
ok(p.process(MAC, b64(frame1), 1100).every((e) => e.type === "seen"), "el mismo anuncio repetido se ignora (duplicado)");
ev = p.process(MAC, b64(makeFrame({ counter: 12, payload: payload(0, null, 480.1) })), 1500);
const pe2 = ev.find((e) => e.type === "packet") as any;
ok(pe2.reading.weightKg === 72.4 && pe2.reading.impedanceHigh === 480.1, "segundo paquete se suma a la misma lectura");
ev = p.process(MAC, b64(makeFrame({ counter: 20, payload: payload(72.1, 64, 515) })), 5000);
const pe3 = ev.find((e) => e.type === "packet") as any;
ok(pe3.reading.weightKg === 72.1 && pe3.reading.impedanceHigh === null, "un pesaje nuevo reinicia la lectura");
ok(p.process("AA:BB:CC:DD:EE:FF", b64(frame1), 6000).length === 0, "anuncios de otros dispositivos se ignoran una vez fijada la MAC");
const wrong = new ScaleFrameProcessor(rb(16), MAC);
ev = wrong.process(MAC, b64(frame1), 1000);
ok(ev.some((e: any) => e.type === "authFailed" && e.failures === 1) && !ev.some((e) => e.type === "packet"), "clave equivocada: avisa 'authFailed', nunca devuelve datos");
const noise = new ScaleFrameProcessor(KEY, null);
ok(noise.process("11:22:33:44:55:66", b64(makeFrame({ type: 0x0153, counter: 1, payload: payload(1, 1, 1), key: rb(16) })), 1).every((e) => e.type === "seen"), "otro sensor Xiaomi cercano (otra clave) no genera falsos avisos");
ok(noise.process("zz", "!!!", 1).length === 0 && noise.process(MAC, "", 1).length === 0, "datos basura no rompen");

// 5) Clave y utilidades
ok(parseBindKey("A1B2C3D4E5F60718293A4B5C6D7E8F90").ok === true, "clave de 32 caracteres → válida");
const t24 = parseBindKey("7a403845c0329aa88983c596");
ok(!t24.ok && (t24 as any).reason === "token24", "el TOKEN de 24 caracteres (el que pegaste) se detecta y se explica");
ok(!parseBindKey("").ok && !parseBindKey("xyz").ok && !parseBindKey("abc123").ok, "vacío / no hex / longitud incorrecta → inválido");
ok(parseBindKey("0x A1B2-C3D4:E5F6 0718 293A 4B5C 6D7E 8F90").ok === true, "tolera espacios, guiones, dos puntos y 0x");
ok(normalizeMac("e84a54:85c55d") === "E8:4A:54:85:C5:5D" && normalizeMac("123") === null && normalizeMac(null) === null, "normaliza la MAC");
const r = rb(37); ok(hex(base64ToBytes(Buffer.from(r).toString("base64"))) === hex(r), "base64 → bytes idéntico a Buffer");


// ---- estimaciones de composición ----
import { estimateBody } from "../src/modules/scale/s400/bodyEstimate";
const m = estimateBody({ weightKg: 75, impedanceOhm: 500, heightCm: 175, ageYears: 30, sex: "male" });
ok(m.fatPct !== null && m.fatPct > 18 && m.fatPct < 27, `hombre 175 cm/30 a/75 kg/500 Ω → grasa ${m.fatPct}% (esperable 18-27)`);
ok(m.waterPct! > 50 && m.waterPct! < 62, `agua ${m.waterPct}%`);
ok(Math.abs(m.fatKg! + m.leanKg! - 75) < 0.2, `grasa ${m.fatKg} kg + magra ${m.leanKg} kg = 75 kg`);
ok(m.bmi === 24.5 && m.bmr === Math.round(750 + 1093.75 - 150 + 5), `IMC ${m.bmi} · metabolismo basal ${m.bmr} kcal (Mifflin-St Jeor)`);
ok(m.muscleKg! > 45 && m.muscleKg! < 65 && m.boneKg! > 2 && m.boneKg! < 4, `músculo ${m.muscleKg} kg · hueso ${m.boneKg} kg`);
const w = estimateBody({ weightKg: 60, impedanceOhm: 550, heightCm: 165, ageYears: 28, sex: "female" });
ok(w.fatPct! > 24 && w.fatPct! < 36, `mujer 165/28/60 kg/550 Ω → grasa ${w.fatPct}% (esperable 24-36)`);
const heavy = estimateBody({ weightKg: 110, impedanceOhm: 420, heightCm: 172, ageYears: 40, sex: "male" });
const lean = estimateBody({ weightKg: 62, impedanceOhm: 560, heightCm: 172, ageYears: 25, sex: "male" });
ok(heavy.fatPct! > lean.fatPct!, `persona con obesidad (${heavy.fatPct}%) tiene más grasa estimada que una delgada (${lean.fatPct}%)`);
const noImp = estimateBody({ weightKg: 70, impedanceOhm: null, heightCm: 170, ageYears: 30, sex: "male" });
ok(noImp.fatPct === null && noImp.bmi !== null && noImp.missing.some((x) => x.includes("impedancia")), "sin impedancia: solo IMC y metabolismo, y avisa");
const noProf = estimateBody({ weightKg: 70, impedanceOhm: 500, heightCm: null, ageYears: null, sex: null });
ok(noProf.fatPct === null && noProf.missing.length >= 3 && noProf.bmi === null, "sin perfil: no inventa nada y dice qué falta: " + noProf.missing.join(", "));
const crazy = estimateBody({ weightKg: 70, impedanceOhm: 3, heightCm: 170, ageYears: 30, sex: "male" });
ok(crazy.fatPct === null && !!crazy.warning, "impedancia absurda → aviso en vez de un número falso");

const big = estimateBody({ weightKg: 70, impedanceOhm: 3500, heightCm: 170, ageYears: 30, sex: "male" });
ok(big.fatPct === null && !!big.warning, "impedancia > 3000 Ω también se rechaza");

console.log(f ? `\n${f} FALLOS` : "\nTODO OK (núcleo S400 + estimaciones)");
if (f) process.exit(1);
