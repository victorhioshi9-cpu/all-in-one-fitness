# v0.11.2 — Fix arranque: pantalla en blanco al abrir la app

Síntoma: al abrir la app, la pantalla se quedaba en blanco y no cargaba nada.

## Causa raíz

El flujo de arranque tenía dos puntos ciegos donde un error de render dejaba
la app en blanco sin feedback:

1. **`index.ts` registraba `App` directamente.** Si algo fallaba durante el
   primer render (antes de que `App` pudiera pintar nada), la pantalla se
   quedaba en blanco porque no había ningún componente liviano que pintara
   primero un fondo oscuro.

2. **`App.tsx` no envolvía todo en un error boundary global.** Si un error
   de render ocurría fuera del `ScreenErrorBoundary` existente (por ejemplo,
   durante el cálculo del tema de navegación o el render de
   `WelcomeSplash`), la app crasheaba sin mostrar nada.

3. **`WelcomeSplash.tsx` reproducía el video sin protección.** Si el video
   `titan_intro.mp4` fallaba al cargarse o renderizarse en algún dispositivo,
   el error no se capturaba y podía dejar la pantalla en blanco.

## Fixes aplicados

### 1. Nuevo `src/Boot.tsx` (53 líneas)
Componente liviano que se registra como root:
- Pinta de inmediato una pantalla oscura (`#0a0607`) con "TITAN WARRIOR" +
  "Iniciando…" — nunca más pantalla en blanco.
- Usa `setTimeout(30ms)` para dejar que el primer frame oscuro se pinte antes
  de cargar el resto.
- Luego `require("./App")` carga la app completa.
- Si el `require` lanza un error, lo muestra en un `ScrollView` con el mensaje
  y el stack en vez de dejar la pantalla en blanco.

### 2. Modificado `index.ts`
- Antes: `registerRootComponent(App)` directo.
- Ahora: `registerRootComponent(Boot)` — Boot pinta el fondo oscuro al
  instante y carga App justo después.

### 3. Modificado `src/App.tsx`
- El componente principal pasa a llamarse `AppInner` (no exportado).
- Nuevo `export default function App()` que envuelve `<AppInner />` en
  `<ScreenErrorBoundary>` a nivel global. Cualquier error de render de
  cualquier subtree se captura y muestra en pantalla.

### 4. Modificado `src/components/WelcomeSplash.tsx`
- Nueva clase `VideoBoundary` (error boundary específico para el video):
  - `getDerivedStateFromError` marca el boundary como fallido.
  - `componentDidCatch` llama a `onFail` para activar el fallback del casco
    estático.
- El `<Video>` ahora va envuelto en `<VideoBoundary onFail={...}>`.
- Si el video falla al renderizarse (no solo al cargar), el boundary lo
  contiene y muestra el casco estático en vez de dejar la pantalla en blanco.

### 5. Modificado `app.config.js`
- `backgroundColor: "#0a0607"` a nivel top-level.
- `androidStatusBar: { backgroundColor: "#0a0607", barStyle: "light-content" }`
  — la status bar coincide con el fondo oscuro desde el primer frame.
- `android.backgroundColor: "#0a0607"`.
- `splash.image` cambia de `./assets/splash.png` a `./assets/icon.png` (usa
  el icono Titan Warrior como splash).
- `splash.backgroundColor: "#0a0607"` — splash oscuro, no blanco.

### 6. Modificado `package.json`
- Añadida dependencia `expo-system-ui: ~3.0.7` (para control del color de
  fondo y status bar en runtime).

## Preservado (no se regresa)
- Módulo BLE S400 completo (`src/modules/scale/s400/`).
- `plugins/with-ble-permissions.js` y su referencia en `app.config.js`.
- `react-native-ble-plx` y `expo-crypto` en `package.json`.
- `app.config.js` en CommonJS (NO se vuelve a `.ts`).
- Tab + Stack.Screen de ScaleScreen en `RootNavigator`.
- `applyDefaultFont()` y fuentes Inter.
- `voiceGuide.ts`/`VoiceGuide.tsx`.
- Workflow con `CI=1` (sin `--non-interactive`).

## Flujo de arranque después del fix

1. Android lanza la app → `registerRootComponent(Boot)` monta `Boot`.
2. `Boot` pinta de inmediato: fondo `#0a0607` + "TITAN WARRIOR" + "Iniciando…".
3. `setTimeout(30ms)` deja que el frame se pinte.
4. `Boot` hace `require("./App")` → carga `App` (que envuelve `AppInner` en
   `ScreenErrorBoundary`).
5. `App` muestra `WelcomeSplash` (con video o fallback estático) mientras
   corre el startup loop.
6. Cuando el startup loop termina → `WelcomeSplash` habilita "ENTRAR".
7. Usuario toca → `RootNavigator` o `OnboardingScreen`.

Si algo falla en cualquier punto, ahora se ve el error en pantalla en vez de
quedar en blanco.
