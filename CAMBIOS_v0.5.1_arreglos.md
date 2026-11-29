# Cambios v0.5.1 — Arreglos (conteo, análisis físico, borrar fotos)

Aplica SOBRE la Fase 1 (v0.5). Descomprime sobre tu proyecto y sobrescribe. Sin dependencias nuevas.

## 1) Conteo de repeticiones (liveFormEngine.ts, CameraScreen.tsx)
Causas encontradas (reproducidas con simulaciones):
- El "arriba" era un ángulo FIJO del preset (170° rodilla, 160° codo). Si tu postura real no llegaba a ese ángulo,
  el motor nunca se "armaba" y no contaba nada.
- Exigía quedarse muy quieto (velocidad < 60°/s); el ruido del detector lo impedía.
- Siempre medía el lado del preset aunque quedara tapado por el cuerpo.
Arreglo: el "arriba" se calibra con tu postura, armar = ángulo estable (no velocidad), se elige el lado que
trabaja/se ve mejor. Se mantienen los filtros contra falsos positivos (ROM ≥70 %, duración, brusquedad, zig-zag).
En pantalla ahora ves "Ángulo X° · cuenta al bajar de Y°" para saber qué lee la cámara.

## 2) Análisis físico por persona (physiqueAnalysis.ts, PhysiqueScreen.tsx, trainingProfile.ts)
- Antes el informe usaba el peso/estatura de TU perfil, sin importar quién salía en la foto → igual para todos.
- Ahora se piden peso, estatura y sexo de LA PERSONA DE LA FOTO (prefijados con tu perfil; "Usar mis datos").
- Categorías por IMC/%grasa: bajo peso, normal, sobrepeso, obesidad, obesidad alta. Cada una da consejos distintos
  (obesidad: bajo impacto, caminata/bici/natación, fuerza con máquinas, sin HIIT con saltos, aviso de salud).
- La foto sigue midiendo proporciones/simetría; NO estima grasa visualmente (no es fiable).

## 3) Rutinas adaptadas (personalization.ts, routineLibrary sin cambios, WorkoutsScreen, HomeScreen, ProfileScreen)
- Antes: todos "intermedio" y el sábado HIIT con burpees/saltos. Ahora el nivel y el impacto dependen del perfil:
  obesidad → Principiante + sustitución de saltos por bici/cuerda de batalla/step-ups, una serie menos y más descanso.
- El perfil ya no marca "Intermedio" por defecto a todos (obesidad → sugiere Principiante).

## 4) Borrar fotos (PhysiqueScreen.tsx)
- Botón "Borrar esta foto", papelera en cada fila del historial y "Borrar todo el historial" (con confirmación).
- Elimina el archivo del teléfono (no solo el registro) y también la copia temporal de la cámara.
