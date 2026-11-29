# Cambios v0.3.9 — Base de alimentos ampliada

- Base local: de ~95 a ~512 alimentos (417 nuevos: carnes, pescados, lácteos, cereales, tubérculos andinos, legumbres,
  verduras, frutas peruanas, bebidas, snacks, comida rápida, +100 platos peruanos, suplementos).
  Datos en src/modules/nutrition/foodDatabaseData.ts (una línea por alimento, fácil de editar/ampliar).
  La precarga es idempotente por nombre y usa una transacción (llega a instalaciones existentes).
- Buscador inteligente (sin tildes, varias palabras, por relevancia; tus alimentos primero).
- "Más alimentos" (desde el buscador y desde el chat cuando algo no se encuentra):
  🔍 buscar online (Open Food Facts + USDA) y guardar en tu base · ➕ crear alimento propio ·
  🍳 recetas con ingredientes · 📥 importar tabla CSV (p. ej. tabla INS/CENAN).
- Chat de comidas: bebidas por volumen ("300 ml de maracuyá" → jugo), "A con B" se separa en dos alimentos,
  los no encontrados abren el buscador/creador.
- Fix: alimentos medidos en unidades empezaban en 100 unidades y subían de 25 en 25; ahora 1 y ±1.
