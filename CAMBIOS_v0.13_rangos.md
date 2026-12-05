# v0.13 · Rangos (Fase 2): Hierro → Titán, sin retroceso

## Qué hay
- **18 escalones**: 6 rangos × 3 subrangos (III → II → I) por **XP acumulada**:
  Hierro · Bronce · Plata · Oro · Platino · Titán (`src/modules/avatar/ranks.ts`).
- **Nunca se baja**: el store guarda `xpPeak` y `rankPeak`. El XP, el nivel y el rango efectivos salen del máximo alcanzado,
  aunque se borren entrenos o se pierda XP de retos.
- **Marco de rango "vivo"** con insignia III/II/I (a partir de 56 px) y colores de marca (Platino y Titán animados, con gema).
  "Automático" = marco de tu rango. Los marcos de rangos ya superados se pueden elegir como cosmético.
- **Celebración** al subir de escalón y al entrar a un rango nuevo. La primera vez (usuarios que ya tenían XP) se guarda el
  rango **sin** celebrar, para no lanzar una avalancha de avisos.
- **Tarjeta de perfil**: muestra "Rango Plata II", barra de progreso al siguiente escalón y XP que faltan.
- **Marcos de constancia** (los anteriores, por racha) se conservan como extra, renombrados "Constancia 30/45/60/75/90"
  para no confundirlos con los rangos. Los ids internos no cambian: lo que cada usuario eligió sigue siendo válido.
- La tarjeta compartible ahora dice **TITAN WARRIOR** (decía el nombre antiguo).

## Escalera (XP acumulada)
| Rango | III | II | I |
|---|---|---|---|
| Hierro | 0 | 250 | 500 |
| Bronce | 800 | 1.400 | 2.000 |
| Plata | 2.800 | 4.200 | 5.600 |
| Oro | 7.500 | 10.000 | 12.500 |
| Platino | 16.000 | 21.000 | 26.000 |
| Titán | 32.000 | 40.000 | 50.000 |

Calibrada con la fórmula real de XP (días × 50 + series × 2 + volumen/500 + mejor racha × 5 + retos + ejercicios libres).
Estimación para alguien que entrena 4 días/semana (~760 XP/sem con retos): Bronce en ~1 sem, Plata en ~4 sem,
Oro en ~2,3 meses, Platino en ~5 meses, Titán III en ~10 meses.

## Respaldo (arregla un hueco)
- `aio_avatar_v1` **no estaba** en el respaldo de la nube: al reinstalar se perdía el XP de retos y los marcos conseguidos.
  Ahora se respalda **sin la foto** (es una ruta local que no existirá) y al restaurar se **fusiona** con lo local
  (máximos de XP/rango, unión de retos cobrados, marcos y títulos): restaurar nunca hace retroceder el progreso.
- Si una foto restaurada apunta a un archivo que no existe, se descarta.

## Compatibilidad
- Guardados antiguos: `xpPeak` toma su XP actual; `rankPeak` se deriva de esa XP al cargar (sin parpadeo).
- Sin tablas ni dependencias nuevas.

## Pruebas
- `npm run test:ranks` → 50 pruebas de la escalera y la fusión de progreso.
- `node --no-warnings scripts/e2e-avatar.js .` → 46 comprobaciones del store real (Node ≥ 22.5): migración, primera sincronización,
  ascenso, no-retroceso, resolución de marcos, foto inexistente, respaldo y restauración (nuevo teléfono y progreso local mayor).
- Control negativo: se rompió a propósito cada regla crítica y las pruebas lo detectaron.
