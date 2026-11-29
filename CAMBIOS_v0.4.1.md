# Cambios v0.4.1 — Coach adaptativo, coach por voz y resumen semanal

⚠️ NUEVA DEPENDENCIA: expo-speech (voz del coach). Antes de subir a GitHub/EAS ejecuta en tu PC:
    npm install        (o: npx expo install expo-speech)
para que package-lock.json se actualice. Después hace falta un build NUEVO (módulo nativo).

## 1) Coach adaptativo de calorías (Más → Coach semanal)
- Cruza tu tendencia de peso real (báscula/HC + registros manuales) con lo que comiste.
- Con 10+ días registrados estima tu gasto real y ajusta el objetivo; con menos, corrige por tendencia con pasos de ≤250 kcal.
- Seguridad: nunca por debajo del basal/1200–1500 en déficit, sin déficit con IMC<18.5, ajuste total ±700, cambios graduales (≤300 por revisión).
- Botón "Aplicar" / "Restablecer". El ajuste se refleja en Nutrición, Mi plan y Menú automático.

## 2) Coach por voz (cámara)
- Dice cada repetición, "una más", "serie completa", avisa fallas de técnica y reps no contadas, cuenta atrás de descanso y "a trabajar".
- Botón 🔊/🔇 en la cámara; la preferencia se recuerda.
- FIX: audioCoach usaba un módulo nativo (AudioCoachModule.kt) que nunca existió en el repo → no sonaba nada, ni en el HIIT.
  Ahora usa expo-speech (misma interfaz). beep() = vibración corta.

## 3) Resumen semanal inteligente
- Puntaje 0-100 (nutrición, entrenamiento, sueño, actividad, hidratación), logros, mejoras y patrones
  (sueño↔comida, fin de semana vs semana, pasos bajos, tendencia de peso).

## Otros
- Fix de tipos en WorkoutsScreen.
