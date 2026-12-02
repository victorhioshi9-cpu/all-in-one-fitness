# v0.11.1 — Pantalla de bienvenida TITAN WARRIOR con video

Reemplaza el `BrandSplash` estático por un `WelcomeSplash` animado con video
de fondo (casco ardiendo en bucle) y mensaje de bienvenida con degradado
"llama".

## Cambios

### Nuevo: `src/components/WelcomeSplash.tsx` (213 lineas)
- Video en bucle (`assets/video/titan_intro.mp4`) como fondo.
- Mensaje "BIENVENIDO" + "TITAN WARRIOR" con degradado dorado-rojo.
- Frase motivacional con animacion de llama.
- Dura minimo ~3.2s y maximo ~8s mientras termina el arranque.
- Si el video no puede reproducirse, muestra el casco estatico como respaldo
  (`videoFailed` state).
- Usa `expo-av` (`Video` + `ResizeMode.COVER`).

### Nuevo: `assets/video/titan_intro.mp4` (468 KB)
- Video MP4 del casco TITAN WARRIOR ardiendo.
- Formato: ISO Media, MP4 Base Media v1 (ISO 14496-12:2003).
- Compatible con `expo-av` en Android.

### Modificado: `src/App.tsx`
- Reemplazado `BrandSplash` por `WelcomeSplash` en el flujo de arranque.
- Nuevo state: `showWelcome` (true al iniciar) y `startupDone` (false hasta
  que terminan los pasos criticos del startup loop).
- Cuando `startupDone` es true, `WelcomeSplash` recibe `ready={true}` y puede
  avanzar a la app principal.
- Cuando el usuario toca "entrar" o pasa el tiempo maximo, `onDone` pone
  `showWelcome=false` y se renderiza el `RootNavigator` (o `OnboardingScreen`
  si no completo el wizard).
- Se PRESERVA `applyDefaultFont()` (que el zip original eliminaba): las fuentes
  Inter se siguen aplicando globalmente.
- Se PRESERVA `loadAppFonts().then((ok) => { if (ok) applyDefaultFont(); })`:
  el flujo de carga de fuentes queda intacto.
- `BrandSplash.tsx` se mantiene en el repo como fallback por si WelcomeSplash
  falla (no se borra).

### Modificado: `package.json`
- Anadida dependencia `expo-av: ~14.0.7` para reproducir el video.
- Se PRESERVAN `react-native-ble-plx` y `expo-crypto` (BLE S400).
- Version sigue en `0.11.0` (cambio menor, no bump).

## Flujo de arranque actualizado
1. App monta -> `fontsReady=false` -> render `<View style={root}/>` vacio.
2. `loadAppFonts()` resuelve -> `applyDefaultFont()` + `fontsReady=true`.
3. `showWelcome=true` -> render `<WelcomeSplash ready={startupDone}/>` con
   el video del casco ardiendo + mensaje "BIENVENIDO TITAN WARRIOR".
4. Startup loop corre en paralelo (loadSettings, openDatabase, initDeviceIdentity,
   supabase, authLinks, syncWorker, audioCoach, widgetBridge).
5. Cuando el startup loop termina -> `setStartupDone(true)` -> WelcomeSplash
   recibe `ready={true}` y habilita el boton "ENTRAR".
6. Usuario toca "ENTRAR" (o pasa el timeout) -> `onDone` -> `showWelcome=false`.
7. Si `onboardingCompleted` -> `RootNavigator` (app principal).
   Si no -> `OnboardingScreen` (wizard de configuracion inicial).

## Preservado (no se regresa)
- `BrandSplash.tsx` sigue en el repo (no se borra, queda como fallback).
- `applyDefaultFont()` y el flujo de carga de fuentes Inter.
- Modulo BLE S400 completo + dependencias.
- `app.config.js` en CommonJS.
- Workflow con `CI=1` (sin `--non-interactive`).

## Notas
- `expo-av` ya viene con Expo SDK 51, no requiere config plugin adicional.
- El video pesa 468 KB, no afecta significativamente al tamano del APK.
- Si el video falla en algun dispositivo, el fallback muestra el casco estatico.
