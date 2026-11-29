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
