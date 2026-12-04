# v0.12 · Ejercicios libres (Fase 1)

Registrar cualquier ejercicio, deporte o actividad **fuera del catálogo**. Lo que el usuario indica cuenta.

## Qué hay
- **Pantalla `FreeExercise`** (Entrenos → "Ejercicio libre" y menú "Más"): registro exprés (nombre + métrica + esfuerzo),
  entrada por frase/dictado ("30 min de bici estacionaria"), autocompletado con tu historial y
  **"Mis ejercicios libres"** (plantillas automáticas de lo que más repites, 1-2 toques).
- **Métricas**: Tiempo · Series (series×reps×peso) · Distancia · Rondas. Esfuerzo suave/moderado/intenso (o RPE) y tipo opcional (fuerza/resistencia/movilidad).
- **Trazabilidad**: cada registro lleva `source = 'free_exercise'`, pero **suma plenamente** a XP, rachas y retos.

## Cómo puntúa (transparente)
- **Series con peso**: se guardan como series reales (ejercicio personalizado `is_custom = 1`) → puntúan con la fórmula normal
  (2 XP/serie + 1 XP/500 kg). Historial, volumen, 1RM y récords funcionan igual.
- **Tiempo / distancia / rondas**: `XP = minutos equivalentes (máx. 180) × esfuerzo` (suave 0.7 · moderado 1 · intenso 1.4).
  Sin duración: 7 min por km, 3 min por ronda. **Tope 150 XP libres por día**.
- Un día cuenta como entrenado desde **10 min equivalentes** (misión "mantener la chispa").

## Datos (aditivo, sin romper nada)
- Tabla nueva `free_activities` (`schema_phase4.sql`), idempotente. **No se modifica ninguna tabla existente.**
- `Snapshot` ampliado solo con campos opcionales (`freeXp`, `freeMinutesByDay`).
- Sincronización: `free_activities` en `SYNCABLE_TABLES`. **Ejecuta `supabase/migration_v0.12_ejercicios_libres.sql`** en Supabase.
  Si no lo haces, la app funciona igual: los registros quedan en el teléfono y se suben cuando exista la tabla.
- Restauración y exportación incluyen la tabla nueva (la restauración no se aborta si falta en la nube).

## Pruebas
- `npm run test:free` → 36 pruebas de la lógica pura (parser de frases y fórmula de XP).
- `node --no-warnings scripts/e2e-free-exercise.js .` → 42 comprobaciones del código real contra SQLite real (Node ≥ 22.5).

## Límite conocido
- Como en el resto de la app, los borrados de `sets` no se propagan a la nube; el registro libre sí se marca como borrado.
