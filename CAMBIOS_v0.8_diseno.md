# v0.8 – Rediseño visual (imágenes, degradados, animaciones)

Sin dependencias nuevas: los degradados usan Skia (ya instalado) y las
animaciones usan `Animated` de React Native. No se tocó el Coach (cámara),
la base de datos ni la lógica de negocio.

## Archivos nuevos
- `assets/img/*.jpg` – 5 portadas por tipo de ejercicio + `hero_home.jpg`.
- `scripts/generate-covers.py` – regenera las portadas (colores/motivos editables).
- `src/theme/images.ts` – mapa de imágenes (`COVERS`, `HERO_HOME`).

## Archivos modificados
- `src/theme/colors.ts` – tokens nuevos (`categoryColors`, `overlay`, `glass`, `glow`). Todo lo anterior intacto.
- `src/components/ui/index.tsx` – nuevos: `GradientFill`, `GradientBox`, `ImageHero`,
  `CoverTile`, `IconBadge`, `FadeIn`. `PrimaryButton` ahora lleva degradado + brillo.
- `src/modules/home/HomeScreen.tsx` – fecha en cabecera, tira de la semana con días
  entrenados, tarjeta "Hoy toca" con imagen, carrusel "Explora por tipo", accesos con iconos de color, entrada animada.
- `src/modules/library/ExerciseLibraryScreen.tsx` – filtros como mosaicos con imagen,
  miniaturas por categoría, etiqueta de nivel; acepta `category` por parámetro desde Inicio.
- `src/modules/library/ExerciseDetailScreen.tsx` – cabecera con portada.
- `src/navigation/RootNavigator.tsx` – barra inferior con píldora en la pestaña activa,
  botón Coach con degradado y brillo, menú "Más" en cuadrícula agrupada.

## Cómo poner fotos reales
Reemplaza cualquier JPG de `assets/img/` manteniendo el nombre (16:9, ~960×540).

---

## Segunda ronda (v0.8.1)

- **Entrenos:** tarjeta de rutina del día con portada (según tipo de rutina), rutinas sugeridas
  como tarjetas con imagen, día activo con brillo, historial con borde de acento.
- **Nutrición:** cabecera con imagen y **anillo de calorías real** (antes era un círculo fijo,
  no mostraba el progreso); pasa a rojo si te excedes.
- **Progreso y Logros:** las pantallas existían pero no estaban en la navegación
  (Progreso navegaba a "Achievements", que no estaba registrada). Ahora están en el
  stack, en el menú "Más" y hay acceso rápido "Progreso" en Inicio.
- **Tipografía Inter:** `assets/fonts/` (4 pesos, subconjunto latino ~56 KB c/u, licencia OFL),
  `src/theme/fonts.ts`, carga en `App.tsx` antes del primer render. La escala `type`
  y los componentes de `ui` ya la usan; los textos con `fontWeight` suelto siguen con la
  fuente del sistema (se pueden migrar poco a poco con `font.bold`, etc.).
- **HUD del Coach (solo estética):** paneles tipo cristal, barra de progreso hacia el objetivo
  de reps y botón "Terminar serie" con brillo. No se tocó la lógica de conteo ni CameraScreen.

## Tercera ronda (v0.8.2)
- **Coach – selector de ejercicios:** cada categoría es un banner con portada; tarjetas y
  steppers con bordes más suaves, botones con brillo, título con Inter. Solo estilos: no se
  tocó la lógica de conteo, peso extra, objetivo de reps, descanso ni FormGuideBox.
