# Cambios v0.8.1 — Arreglos de la auditoría

Sin dependencias nuevas. Aplica sobre la v0.8.

## 1) Supabase: políticas RLS que bloqueaban toda la sincronización (supabase/schema.sql)
- Causa: set_device_context usaba set_config(..., true) (vive solo en esa petición). El upsert siguiente llegaba sin
  valor, la política comparaba device_id = NULL y Postgres rechazaba las escrituras en silencio.
- Arreglo: nueva función app_device_id() que lee la cabecera x-device-id (ya enviada por el cliente) y las 45
  políticas la usan con (select app_device_id()).
- ACCIÓN NECESARIA: volver a ejecutar supabase/schema.sql en el SQL Editor. Ver supabase/README.md.
- No probado contra una base Supabase real (no había Postgres disponible): revisado de forma estática.

## 2) Coach semanal: ya cuenta el entreno de hoy (coach/weeklyDataService.ts)
- Antes solo contaba sesiones "completed"; la de hoy queda "in_progress" hasta 3 h después de la última serie.
- Ahora cuenta completed + in_progress con al menos una serie. Probado contra el esquema SQLite real:
  la consulta vieja daba 1 sesión; la nueva da 2 (y ignora sesiones vacías y las de hace semanas).

## 3) Eliminado src/modules/camera/CameraScreen.tsx.backup (803 líneas, había reaparecido).

## 4) Versión
- package.json / app.config.ts / package-lock: 0.3.0 → 0.8.1; android.versionCode 3 → 9.
- Recuerda subir versionCode en +1 en cada build que quieras instalar como actualización.
