# Cambios v0.3.8 — Registro de comidas por chat

Nutrición → tarjeta "💬 Cuéntame qué comiste".
- Escribes (o dictas con 🎤 del teclado) en español: cantidades en g/gr/kg/ml/litros, vasos, tazas, cucharadas,
  unidades ("2 huevos", "media palta"), y la comida ("desayuno", "almuerzo", "cena", "snack"; también
  "eso fue en el almuerzo y en la cena ...").
- El agua va a hidratación; la comida a nutrition_logs con kcal/macros calculados.
- Vista previa editable (cambiar alimento, cantidad, comida, quitar) antes de "Añadir a mi día".
- Parser 100 % local: src/modules/nutrition/mealParser.ts (probado con frases reales).
- Base de alimentos: añadidos verduras mixtas, ensalada, choclo, jugo, gaseosa, naranja, pan francés, mantequilla,
  aceite vegetal, azúcar, miel y chocolate. La precarga ahora es idempotente por nombre (llega a instalaciones existentes).
- Fix: kcal NaN en productos del escáner cuando Open Food Facts no trae energía.
