# v0.9 — Cuentas, respaldo/restauración, medidas corporales, números tecleables

## 1) ARREGLOS CRÍTICOS DEL SYNC (verificados con SQLite real)
El sync que venía en el zip no podía subir nada:
- `SELECT` de columnas inexistentes en SQLite (`device_id`, `bone_mass_kg`, `water_mass_kg`, `created_at`
  en rep_events/personal_records) -> `no such column: device_id` en cada intento (reproducido con el
  syncService original).
- `sets`/`personal_records` tienen FK a `exercises` en la nube, pero `exercises` nunca se subía.
- Filas encoladas de tablas no sincronizadas (routines, foods...) quedaban pendientes para siempre y el worker
  reintentaba cada 5 s sin parar.
- Faltaban triggers: `nutrition_logs`, `hydration_logs`, `rep_events`, `personal_records` nunca se encolaban,
  y las **ediciones** (p. ej. un entreno que pasa a `completed`) tampoco.
- Tras iniciar sesión, supabase-js usa el rol `authenticated`, que no tenía permisos (solo `anon`).

## 2) Cuenta + respaldo (correo y Google)
- `src/modules/cloud/accountService.ts`, `restoreService.ts`, `stateBackup.ts`, `account/AccountScreen.tsx`.
- Más -> **Mi cuenta y respaldo**, y en el registro: «¿Ya tienes cuenta? Inicia sesión».
- Reinstalar/cambiar de teléfono: iniciar sesión restaura entrenos, series, comidas, agua, medidas, récords,
  perfil, plan y ajustes.
- Requiere ejecutar `supabase/migration_v0.9_cuentas.sql` y configurar Google (ver `supabase/README.md`).

## 3) Medidas corporales
- Pantalla **Medidas** (Más / Inicio): peso, cuello, hombros, pecho, cintura, cadera, brazo, antebrazo, muslo, pantorrilla.
- Calcula % de grasa (método Navy), IMC, cintura/altura, cintura/cadera, masa magra/grasa.
- **Recomendación de peso** usando tu composición (no solo el IMC), según tu objetivo.
- «Usar X% de grasa en mi plan» alimenta el cálculo de calorías/proteína.
- Paso **opcional** en el registro (cintura/cuello/cadera).
- Migración local automática (`ensureExtraColumns`) para instalaciones existentes.

## 4) Números tecleables
- Tocar el número de edad/altura/peso/% grasa (registro y perfil) permite escribirlo directo; − / + siguen.

## Pruebas
- `npm run test:cloud` (Node 22+): 39 comprobaciones de subida, vinculación, reinstalación y restauración.
