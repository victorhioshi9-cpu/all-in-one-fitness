# Cambios v0.5 — Fase 1 (rediseño visual)

## Cómo aplicarlo
Descomprime este zip SOBRE la carpeta de tu proyecto (mismas rutas; sobrescribe los 4 archivos modificados).
NO añade dependencias nativas: usa Skia, Reanimated e Ionicons (@expo/vector-icons), que ya vienen con tu proyecto.
Corre `npx tsc --noEmit` y luego un build normal. (Opcional: borra src/modules/camera/CameraScreen.tsx.backup)

## Nuevo
- Cuerpo humano interactivo (frente/espalda) dibujado con Skia: src/modules/muscles/BodyMap.tsx
- Modelo estructurado de músculos (16 grupos) derivado de tus presets, sin editarlos: muscles.ts
  (primarios + secundarios, nivel, categoría). Los 83 ejercicios quedan mapeados.
- Biblioteca de ejercicios: toca un músculo -> filtra ejercicios; búsqueda y filtro por categoría.
- Detalle de ejercicio: músculos principal/secundario en el cuerpo, técnica clave, tu historial/1RM,
  ejercicios similares y botón "Entrenar con Coach AI" (abre la cámara con ese ejercicio).
- Pantalla de Inicio: saludo + racha, rutina de hoy, anillos (kcal, proteína, pasos, sueño),
  readiness, recuperación muscular y accesos rápidos.
- Recuperación muscular en cuerpo (rojo <24h, naranja 24-48h, lima 48-72h, verde >72h).
- Primitivas de UI: Card, Chip, SectionHeader, PrimaryButton, ProgressRing, Icon.
- Tema: tipografía, sombras y colores de cuerpo en theme/colors.ts.

## Modificado
- navigation/RootNavigator.tsx: pestañas con iconos (Inicio, Ejercicios, Coach al centro, Entrenos, Nutrición);
  Readiness y Salud pasan a pantallas accesibles desde Inicio y "Más"; menú "Más" con iconos.
- camera/CameraScreen.tsx: acepta params { exerciseId, nonce } para abrir un ejercicio directo.
- entrenos/WorkoutsScreen.tsx: la herramienta "heatmap" muestra primero el cuerpo de recuperación.
- theme/colors.ts: tokens nuevos (no cambia ninguno existente).
