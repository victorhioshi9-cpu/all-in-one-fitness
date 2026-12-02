# v0.11.0 — TITAN WARRIOR (rediseño rojo-dorado + iconos MDI)

Cambio de marca completo: la app pasa a llamarse **TITAN WARRIOR** con paleta
rojo carmesí + dorado sobre fondo negro cálido, iconos reales de gimnasio
(MaterialCommunityIcons) y nuevas utilidades para fotos de rutinas.

## Marca
- **Nombre de la app:** `TITAN WARRIOR` (en `app.config.js` y `package.json`).
- **Paleta fase 2 (rojo-dorado):**
  - Fondo `#0a0607` (negro cálido), superficies `#171012`/`#241719`.
  - Acento `#f2b230` (dorado), ember `#c8141f` (rojo carmesí, llamas del icono).
  - Gradient primary `[#e8a01a, #ffd56b]`.
  - `adaptiveIcon.backgroundColor: #140808`.
- **Nuevos iconos** (`assets/icon.png` y `assets/adaptive-icon.png`).

## Iconos MDI (MaterialCommunityIcons)
- `src/components/Icon.tsx` reescrito:
  - Usa `MaterialCommunityIcons` de `@expo/vector-icons` (cero deps nuevas).
  - Iconos reales de gimnasio: mancuerna, kettlebell, brazo, corredor, cinta
    métrica, báscula, etc.
  - Traducción automática de nombres Ionicons → MDI (`ION_TO_MDI`).
  - Para pedir un icono MDI directo: `name="mci:dumbbell"`.
  - Si un nombre no existe en la versión instalada, cae a Ionicons (nunca
    muestra el cuadro con "?").
- `RootNavigator.tsx`: tabs con `TabIcon` (píldora de fondo al activarse):
  - Inicio: `home`/`home-outline`
  - Ejercicios: `mci:arm-flex`/`mci:arm-flex-outline`
  - Entrenos: `mci:dumbbell`
  - Nutrición: `mci:food-apple`/`mci:food-apple-outline`

## Pantallas rediseñadas con la paleta fase 2
- Home, Onboarding, Account, Calendar, Camera (+ GhostPacer, RepCounterHUD),
  Entrenos (HIITTimer, PostWorkoutSummary), Health, Library (ExerciseLibrary,
  PoseAnimator), MealPlanner, Muscles (BodyMap), Nutrition (NutritionScreen,
  BarcodeScanner), Periodization, Profile, Recommendations, Reminders,
  Stats (Achievements), UI components (`components/ui/index.tsx`).

## Utilidades nuevas para fotos
- `scripts/process-photos.py`: unifica fotos de distintas fuentes (mismo
  recorte, tamaño, contraste y oscurecido, con tinte opcional del color de
  marca). Requiere Pillow.
- `scripts/gen-exercise-images.js` actualizado para generar `routineImages.ts`.
- `src/theme/routineImages.ts` (auto-generado): imagen por rutina
  (`assets/routines/<id>.jpg`). Sin imagen → portada por tipo.
- `assets/routines/README.md`: carpeta donde poner las fotos de rutinas.
- `src/theme/exerciseImages.ts` y `src/theme/images.ts` actualizados.

## Preservado (no se regresa)
- **Módulo BLE S400 completo:** `src/modules/scale/s400/{ScaleScreen,
  miCloudLogin, s400Auth, s400Crypto, s400Parser}` + `plugins/with-ble-permissions.js`.
- **Dependencias BLE:** `react-native-ble-plx` y `expo-crypto` en `package.json`.
- **`app.config.js` en CommonJS** (NO se vuelve a `app.config.ts`).
- **Plugin BLE** declarado en `app.config.js` → `plugins` array.
- **Tab "Báscula S400 (BLE)"** en `RootNavigator` + `Stack.Screen name="Scale"`.
- **`voiceGuide.ts`/`VoiceGuide.tsx`** en `src/modules/voice/`.
- **Fix de build** `CI=1` en el workflow (sin `--non-interactive`).

## Versiones
- `app.config.js`: `version: "0.11.0"`, `versionCode: 11`.
- `package.json`: `"version": "0.11.0"`.

## Notas
- El workflow `.github/workflows/android-apk.yml` NO se modifica en este commit
  (el usuario gestiona el build manualmente). Sigue con `CI=1` y el sanity
  check de `app.config.js` que ya estaba en el remoto.
- Si al abrir la app no se ven los iconos MDI, verificar que
  `@expo/vector-icons` esté instalado (viene con Expo SDK 51, no es dep nueva).
