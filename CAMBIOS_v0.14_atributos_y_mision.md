# v0.14 · Atributos RPG y misión del día (Fase 3)

## Atributos (Perfil → "ATRIBUTOS")
Además del nivel y el rango, tres frentes de progreso separados, cada uno con su nivel (curva 40·n·(n−1)).
Entrenes lo que entrenes, siempre hay uno que sube.

| Atributo | Cómo sube |
|---|---|
| **Fuerza** | 2 por serie + 1 por cada 500 kg de volumen + actividades libres marcadas como fuerza |
| **Resistencia** | 2 por cada 1.000 pasos al día (máx. 30/día) + cardio libre (tiempo, distancia, rondas) |
| **Disciplina** | 20 por día entrenado + 5 por día de mejor racha + 10 por reto semanal + 60 por semana perfecta + movilidad libre |

Como el XP y el rango, **nunca bajan** (el perfil guarda el máximo alcanzado) y se incluyen en el respaldo.
El tope diario de XP de ejercicios libres se reparte proporcionalmente entre atributos.

## Misión de hoy · "Modo día ocupado" (Inicio)
Tres niveles de cumplimiento en vez de "todo o nada":
| Nivel | Minutos del día | XP |
|---|---|---|
| ⚡ Chispa | 10 | +5 |
| 💪 Normal | 30 | +10 |
| 🔥 Overdrive | 60 | +20 |

- Minutos del día = series × 2,5 + minutos de ejercicios libres. Cualquier registro cuenta.
- Se cobra **solo**, una vez por nivel y día (hoy y ayer, por si entrenas tarde). Lo cobrado **no se pierde** si luego se borra un registro.
- Sin castigo: es un extra. Máximo 35 XP/día.
- **Misiones rápidas de 10-15 min** (caminata, circuito, flexiones, sentadillas, movilidad): abren "Ejercicio libre" ya rellenado; todas alcanzan la Chispa.
- Las misiones de más de 7 días se podan del mapa de retos cobrados (no se pueden volver a cobrar). Los retos semanales y semanas perfectas no se tocan.

## Efecto sobre la escalera de rangos
La misión del día suma XP al rango. Con los mismos perfiles de la calibración de la fase 2 (minutos de sesión = series × 2,5):

| Perfil | Min/sesión | XP misión/día | XP misión/semana | Efecto sobre su XP semanal |
|---|---|---|---|---|
| Ligero (2 días, 12 series) | 30 | 15 | 30 | +11% |
| Regular (4 días, 20 series) | 50 | 15 | 60 | +8% |
| Intenso (6 días, 25 series) | 62 | 35 | 210 | +15% |

Los tiempos estimados de la fase 2 se acortan entre un 8% y un 15% según el perfil. Tope teórico: 35 XP/día.
(Estimación con supuestos propios, no medición con usuarios reales.)

## Compatibilidad
- Guardados anteriores: los atributos empiezan en 0 y se calculan en la primera sincronización. Sin tablas ni dependencias nuevas.

## Pruebas
- `npm run test:attrs` → 48 pruebas (atributos, curva de niveles, misión, poda, misiones rápidas).
- `npm run test:ranks` → 53 · `npm run test:free` → 40.
- `node --no-warnings scripts/e2e-avatar.js .` → 69 comprobaciones del store real (misión del día, ayer, poda, atributos, respaldo).
- `node --no-warnings scripts/e2e-free-exercise.js .` → 42.
- Control negativo: se rompió a propósito cada regla crítica y las pruebas lo detectaron.
