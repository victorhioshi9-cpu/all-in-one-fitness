# v0.10 — Acabado premium (consistencia, movimiento, marca, resumen de entreno)

Sin dependencias nuevas y SIN vibración/haptics (la pantalla se usa a distancia).

## 1) Consistencia
- **Tipografía Inter en toda la app:** 368 `fontWeight` migrados a familias Inter (en Android no se combinan)
  y fuente por defecto global (`applyDefaultFont` en `src/theme/fonts.ts`) para todo texto sin familia propia.
- **Emojis de interfaz -> iconos vectoriales** (`Glyph` en `components/Icon.tsx`). Se mantienen los emojis de alimentos
  (son contenido). Las marcas ✓/✗ con significado (técnica buena/mala, "Aplicado") se conservaron.
- Radios, bordes y tarjetas unificados; Inicio, Ejercicios, Detalle, Entrenos, Más, barra inferior y selector del Coach
  con el mismo lenguaje visual.

## 2) Imágenes
- Portadas por tipo (`assets/img`) en Inicio, Ejercicios, Entrenos y Coach.
- **Foto por ejercicio (opcional):** pon `assets/exercises/<id>.jpg` y ejecuta `node scripts/gen-exercise-images.js`.
  Sin foto, se usa la portada de su categoría. (Las portadas incluidas son ilustraciones generadas, no fotos reales.)

## 3) Movimiento
- Anillos que se llenan animados, números que suben contando (`AnimatedNumber`), gráficas que crecen/dibujan
  (barras, línea con relleno, HBar), entrada escalonada (`FadeIn`), `Skeleton` listo para cargas.
- **Línea de meta en la gráfica de peso:** tu peso objetivo recomendado (según medidas y objetivo).

## 4) Celebración
- **Terminar entreno** (Coach, tarjeta "Entreno en curso" -> Terminar) -> pantalla de resumen con volumen animado,
  comparación con tu entreno anterior, récords reales (solo si ya había historial), lista de ejercicios,
  confeti y botón Compartir. El cierre se sube a la nube (trigger UPDATE).
- Banner de récord del Coach con icono de trofeo y brillo.

## 5) Marca
- Nuevo **icono**, **icono adaptable** (Android) y **splash** (`assets/`; el icono anterior queda en `assets/brand/`).
  `scripts` no los regenera: son provisionales, reemplázalos por tu logo definitivo cuando lo tengas.
- Pantalla de arranque de marca (`BrandSplash`) mientras cargan fuentes/servicios.
- **Saludo con tu nombre** ("Buenos días, Ana"): se pide en el registro (opcional) y se edita en Mi perfil.

## 6) Detalles
- `EmptyState` (Ejercicios sin resultados, día libre en Entrenos, Medidas sin historial), `BottomSheet`
  ("Cómo medirte bien" en Medidas), mosaicos con imagen para filtros de categoría.

## Pruebas
`npm run test:cloud` · `npm run test:summary` · `npm run test:calc`  (Node 22+)

## Notas
- Si algún texto se ve mal tras el cambio de tipografía, revisa que `assets/fonts/*.otf` estén presentes.
- `app.config.ts`: splash -> `assets/splash.png`, `adaptiveIcon` añadido. Hay que recompilar la app.
