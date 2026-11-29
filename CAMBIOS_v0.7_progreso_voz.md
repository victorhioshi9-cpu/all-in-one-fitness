# Cambios v0.7 — Guardado real, Progreso, Logros y Coach por voz

Acumulativo (incluye v0.5, v0.5.1 y v0.6). Descomprime sobre tu proyecto y sobrescribe.
REQUIERE: `npx expo install expo-speech` y un build nuevo (módulo nativo de voz). Sin él todo funciona pero en silencio.

## 0) Hallazgo crítico: la app NO guardaba nada
- `persistSet` no se llamaba desde ninguna pantalla, ningún código creaba la fila del entreno y la tabla
  `exercises` nunca se rellenaba (las series la referencian con clave foránea). Resultado: historial, rachas,
  volumen, 1RM, récords, recuperación muscular y doble progresión leían tablas vacías.
- Nuevo persistence/sessionRecorder.ts: siembra el ejercicio, abre/cierra sesiones (corte a las 3 h sin series),
  guarda cada serie (volumen efectivo con peso corporal en calistenia, 1RM Epley), detecta récords personales
  y guarda el descanso real. Probado contra tu esquema SQLite real (claves foráneas y triggers activos).
- Las series hechas ANTES de esta versión no se guardaron nunca: las gráficas empiezan vacías y se llenan al entrenar.

## 1) Progreso y gráficas (stats/ProgressScreen.tsx, components/charts)
Resumen semanal/mensual en texto, tarjetas con variación, volumen por día/semana, volumen por músculo, pasos,
sueño, peso, "hace 30 días vs hoy" y comparador de fotos lado a lado. Pasos/sueño/peso vienen de Health Connect
con caché local (los días pasados no se vuelven a leer).

## 2) Logros y racha (stats/AchievementsScreen.tsx)
19 logros con progreso visual (constancia, fuerza, actividad, descanso, nutrición) + racha con anillo y últimos 7 días.
Banner en Inicio al desbloquear. Un logro ya obtenido no se pierde.

## 3) Coach por voz y descanso (camera/CameraScreen.tsx, audioCoach/)
- El AudioCoachModule.kt del README NO existe en el proyecto: audioCoach.speak() no hacía nada (tampoco en HIIT).
  Ahora usa expo-speech si falta el módulo nativo.
- Dice el número de cada rep, "última", "Listo" al armarse, avisos de técnica cortos (sin repetirse), "No contó…",
  "Serie completa. Descansa 90 segundos", cuenta atrás (30 s, 10 s, 3-2-1) y "Serie N. ¡Vamos!". Botón de silencio en pantalla.
- Descanso: nuevo +30 s; el descanso real tomado se guarda por serie.
- Aviso de récord personal (banner + voz).

## 4) Detalle de ejercicio
Evolución del 1RM, sugerencia de próxima carga (doble progresión) y descanso medio, con tus datos reales.
