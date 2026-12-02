# Fotos de rutinas (opcional)

Una imagen por rutina, con el **id** de la rutina como nombre:

    routine_push_day.jpg        routine_pull_day.jpg        routine_leg_day.jpg
    routine_cardio_core.jpg     routine_full_body_beginner.jpg   routine_upper_body.jpg
    routine_hiit_quemadora.jpg  routine_movilidad_recuperacion.jpg

Aparecen en la tarjeta «Hoy toca» de Inicio y en las rutinas de Entrenos. Luego ejecuta:

    node scripts/gen-exercise-images.js

Sin foto, se usa la portada de su tipo. Para que fotos de distintas fuentes se vean como un solo set
(mismo recorte, tono y oscurecido), pásalas antes por:

    python3 scripts/process-photos.py MIS_FOTOS/ assets/routines/ --ratio 16:9
