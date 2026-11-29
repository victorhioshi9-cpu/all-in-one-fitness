# Cambios v0.6 — Fase 2 (poses animadas + técnica escrita)

Acumulativo: incluye Fase 1 (v0.5) y los arreglos v0.5.1. Descomprime sobre tu proyecto y sobrescribe.
Sin dependencias nuevas (usa Skia, ya instalado).

## Nuevo: "Cómo se hace" en el detalle de cada ejercicio
- Muñeco animado (Skia) que ejecuta la pose correcta con fases ("Baja"/"Sube"…), pausa y velocidad 0.5×.
- Resalta en naranja el segmento del músculo principal y muestra tenue el otro extremo del recorrido.
- 61 de 83 ejercicios animados (30 patrones de movimiento compartidos: sentadilla, bisagra, zancada, press,
  remos, curls, flexiones, dominadas, máquinas, hip thrust…). Los 22 sin animación (burpee, battle rope,
  saltos, cardio…) muestran solo el texto.
- Guía escrita por patrón: paso a paso (4), errores comunes (3), respiración y consejo, más una nota
  específica por variante (martillo, sumo, diamante, goblet…).
- Archivos: library/movement/{skeleton,patterns,techniqueGuides}.ts y PoseAnimator.tsx.

## Cómo añadir/ajustar un ejercicio
- Un ejercicio nuevo que sea una variante: añade su id en EXERCISE_PATTERN (patterns.ts) apuntando al patrón.
- Un movimiento nuevo: crea un patrón con dos poses (a = inicio, b = final). Ángulos en grados desde "abajo",
  positivos hacia delante. Modos: stand, floor, hang, hipFixed, hipIK, bridge, split, front.
- Las ilustraciones son orientativas (vista lateral; "front" solo en elevaciones laterales y jumping jack).
