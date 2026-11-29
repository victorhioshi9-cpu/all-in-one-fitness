# Cambios v0.8 — Comandos de voz

Acumulativo (incluye v0.5 → v0.7). Descomprime sobre tu proyecto y sobrescribe.

## INSTALAR ANTES DE COMPILAR (obligatorio)
    npx expo install expo-speech
    npm install expo-speech-recognition@sdk-51
Luego build nuevo (módulos nativos). Si compilas sin instalar el segundo paquete, `expo prebuild` falla
porque app.config.ts ya lista el plugin: instálalo primero o quita ese bloque.

## Comandos (di la frase con el micrófono activado en la cámara)
| Dices | Hace |
|---|---|
| "inicia" / "inicia el contador" / "empieza" | Cuenta 3-2-1 para que te coloques y empieza una serie nueva |
| "detente" / "pausa" / "para" / "stop" | Pausa TODO (conteo, cámara y descanso). Actúa al instante |
| "continúa" / "sigue" | Reanuda |
| "empecemos de nuevo" / "reinicia" / "otra vez" | Descarta la serie en curso y empieza de cero |
| "terminé" / "descanso" | Cierra la serie y arranca el descanso |
| "saltar descanso" / "siguiente" / "inicia" (en descanso) | Termina el descanso |
| "más tiempo" / "treinta segundos más" / "un minuto más" | Alarga el descanso |
| "cuántas llevo" | Dice cuántas repeticiones llevas |
| "suma una" / "quita una" | Corrige el contador |
| "peso 60 kilos" / "ochenta y dos coma cinco kilos" | Pone el peso extra |
| "doce repeticiones" | Pone el objetivo de repeticiones |
| "empieza sentadillas" / "press de banca" / "vamos a hacer dominadas" | Elige el ejercicio |
| "otro ejercicio" / "menú" | Vuelve a la lista |
| "silencio" / "activa la voz" | Apaga / enciende la voz del coach |
| "voltea la cámara" | Cambia de cámara |
| "ayuda" | Lista de comandos |

## Cómo funciona (voice/)
- voiceCommands.ts: intérprete puro con sinónimos, sin acentos, números en español y nombres de ejercicio.
  62 pruebas automáticas (incluye frases que NO deben ser órdenes).
- OwnSpeechFilter: el coach no se obedece a sí mismo ("Descansa 90 segundos" no dispara "descanso").
- useVoiceControl.ts: escucha continua con reinicio automático (Android ≤12 no soporta modo continuo),
  solo actúa en resultados finales salvo "detente" (instantáneo), evita repeticiones y bucles de reinicio.
- CameraScreen: botón de micrófono en el HUD, aviso de lo entendido ("🎙 Pausar"), banner PAUSADO,
  pausa real (detiene también la detección de pose para ahorrar batería).

## Limitaciones conocidas
- El reconocedor de Android (Google) suele necesitar internet y puede hacer un pitido al reiniciarse.
- En un gimnasio con música alta acierta menos; "detente" es la orden más fiable.
- Android 12 o anterior: el modo continuo se emula reiniciando; puede haber pequeños huecos.
