# v0.11.3 — Báscula Xiaomi S400: lectura por anuncios Bluetooth (sin conectar)

## Qué pasaba
Al pulsar «Buscar y conectar báscula» salía:
`Characteristic 00000019-… write failed for device E8:4A:… and service 0000fe95-…`
La app intentaba CONECTARSE por GATT y hacer un «handshake» escribiendo en la característica 0x0019. La S400
no funciona así: la báscula rechaza esa escritura. (El código anterior además asumía un formato de datos
inventado —CSV con grasa, agua, «body score»…— que la báscula nunca envía.)

## Cómo funciona de verdad (documentación de ESPHome `xiaomi_body_scale`)
La S400 NO se lee conectándose. En cada pesaje emite paquetes Bluetooth MiBeacon v5 CIFRADOS (24 bytes,
servicio 0xFE95). Se escuchan de forma pasiva y se descifran con la clave de 32 caracteres (BLE KEY)
usando AES-128-CCM. Cada pesaje trae 2 paquetes: (1) peso + pulso + impedancia 50 kHz, (2) impedancia 250 kHz.

## Qué cambia
- `miBeacon.ts` (nuevo): AES-128 + CCM escritos desde cero, cabecera, carga útil y procesador de anuncios
  (descifra, quita duplicados, junta los 2 paquetes, detecta clave incorrecta). Sin dependencias.
- `s400Listener.ts` (nuevo): escaneo pasivo con react-native-ble-plx. Se escanea SIN filtro de servicio porque
  la S400 usa «service data»; un filtro por UUID no vería nada.
- `bodyEstimate.ts` (nuevo): % grasa, agua, músculo, hueso, masa magra, IMC y metabolismo basal ESTIMADOS.
- `ScaleScreen.tsx` (reescrita): campo de clave BLE KEY (32 caracteres), MAC opcional, escucha, resultado y
  botón «Guardar en mis medidas» (peso + grasa estimada, fuente `scale_s400`). Si pegas el TOKEN de 24
  caracteres, la app te explica que hace falta el BLE KEY. Botón «Compartir diagnóstico».
- `scripts/testS400.ts` (nuevo): 41 pruebas (`npx tsx scripts/testS400.ts`).

## Qué debes hacer
1. Necesitas el **BLE KEY (32 caracteres)**, NO el token de 24. Con Xiaomi-Cloud-Tokens-Extractor, busca tu
   báscula (puede llamarse `xiaomi.scales.ms110` o `yunmai.scales.ms103/ms104/ms107`) y copia «BLE KEY».
   El que pegaste (`7a40…c596`, 24 caracteres) es el token: no sirve para la S400.
2. Si vuelves a vincular la báscula en Mi Home, la clave cambia.
3. Pégala en la pantalla, pulsa «Escuchar báscula» y súbete descalzo y quieto.

## Qué mide la báscula y qué se estima
- MEDIDO (viene en el paquete): peso, pulso e impedancia (50 y 250 kHz).
- ESTIMADO (fórmula abierta de la comunidad, solo con la impedancia de 50 kHz): grasa, agua, músculo, hueso,
  masa magra. La app de Xiaomi usa un algoritmo propietario no público: los números pueden no coincidir.
  Sirven para ver tendencia, no como diagnóstico. Necesitan estatura, edad y sexo en tu perfil.
- La versión anterior decía «datos reales medidos por la báscula, no estimaciones»: era incorrecto.

## ARCHIVOS A BORRAR (código obsoleto que ya nadie usa)
    src/modules/scale/s400/s400Auth.ts
    src/modules/scale/s400/s400Parser.ts
    src/modules/scale/s400/s400Crypto.ts
    src/modules/scale/s400/miCloudLogin.ts   (apuntaba a un proxy inexistente: no envíes tu contraseña Xiaomi a ningún sitio)

## Verificado / NO verificado
- Verificado: descifrado y formato contra la criptografía de Node y la especificación de ESPHome; 41 pruebas.
- NO verificado: no se probó con un paquete REAL de tu S400. Si el contador «de tu báscula» queda en 0 pero
  ves anuncios Xiaomi, pulsa «Compartir diagnóstico»: envía los paquetes cifrados (sin tu clave) para poder
  comprobar el formato exacto con datos reales.
