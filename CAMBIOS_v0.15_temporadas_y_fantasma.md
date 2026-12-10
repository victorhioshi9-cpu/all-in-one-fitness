# v0.15 · Temporadas, modo fantasma, regreso y tarjetas con privacidad (Fase 4)

## Temporadas de 28 días (Inicio)
- Ciclos de **28 días (4 semanas, lunes a domingo)**, iguales para todos. Temporada 1 = 5-ene-2026.
- **Meta: 12 días entrenados de 28** (≈ 3 de cada 7). La tarjeta muestra el avance, los días que quedan y el rango de fechas.
- Al **cerrar** una temporada se guarda su resumen (días, series, volumen, minutos, mejor racha, retos, récords) y se celebra.
  Meta cumplida = **+100 XP** una sola vez. Una temporada vacía no se registra ni se muestra (nada que castigue).
- **El rango es permanente**: la temporada no lo toca.
- **Resumen compartible** como imagen (botón "Ver resumen" en la tarjeta de Inicio).
- Primera sincronización: sin avalancha de resúmenes antiguos, **salvo la temporada que cerró hace ≤ 7 días**
  (así quien instala justo después de un cierre lo ve, una sola vez).
- **Marcos de temporada** (cosméticos, separados de la escalera de rangos): se desbloquean al completar 1, 3, 6 y 12 temporadas.

## Modo fantasma (Progreso)
- Tu **semana actual (últimos 7 días)** contra el **promedio de tu yo de hace 2, 3 y 4 semanas**: días entrenados, series,
  volumen y minutos activos. Nunca se compara con otras personas.
- Mensaje amable: si bajaste es **"semana de recarga"** y recuerda que el rango no baja. Sin lenguaje punitivo ni rojos.
- **Récords reales de la semana**: solo mejoras de tu propia marca (la primera serie de un ejercicio nuevo no cuenta).

## Regreso tras una pausa
- Entrenar hoy después de **≥ 7 días de descanso** se celebra (+25 XP, una vez por regreso). La pausa no se castiga nunca.

## Tarjetas compartibles con privacidad
- La tarjeta de perfil y el resumen de temporada ahora **muestran solo lo que tú elijas**: nombre, foto, rango, nivel y XP,
  atributos, entrenos y racha, volumen. Ocultar el rango también oculta el marco; ocultar el nivel oculta su insignia.
- La preferencia se guarda y va en el respaldo (manda la local). Por defecto se muestra todo, como antes.

## Datos y compatibilidad
- Sin tablas ni dependencias nuevas. Guardados anteriores: cursor de temporada -1, sin resúmenes, privacidad por defecto.
- `Snapshot` gana `volumeByDay` (opcional). El respaldo fusiona temporadas (unión; gana el resumen con más días) y cursor (máximo).
- Los bonos de regreso y de temporada **no** cuentan como "retos semanales" para el atributo Disciplina.
- Efecto en XP: temporada completada +100 (≈ +3 % para quien entrena 4 días/sem); regreso +25 por vuelta. Marginal.

## Pruebas
- `npm run test:prog` → 68 · `test:ranks` → 60 · `test:attrs` → 48 · `test:free` → 40.
- `node --no-warnings scripts/e2e-avatar.js .` → 115 (store real) · `e2e-free-exercise.js .` → 51 (SQLite real, incl. récords).
- Control negativo con 11 mutantes (reglas de cierre, idempotencia, silencio inicial, privacidad, récords, ventana fantasma…): todos detectados.
  Dos escaparon al principio por pruebas débiles y se reforzaron.
