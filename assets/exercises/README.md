# Imágenes de ejercicios (opcional)

Pon aquí una imagen por ejercicio con el **id** del ejercicio como nombre de archivo:

    squat.jpg   push_up.png   pull_up.jpg   ...

(los ids están en `src/modules/biomechanics/exercisePresets.ts`). Formato recomendado: 16:9 o 4:3, ~900 px de ancho.

Luego ejecuta:

    node scripts/gen-exercise-images.js

y se regenera `src/theme/exerciseImages.ts`. Los ejercicios sin imagen siguen usando la portada de su categoría.

Origen de las imágenes: usa fotos propias o bancos con licencia que lo permita (revisa la licencia antes de publicar la app).
