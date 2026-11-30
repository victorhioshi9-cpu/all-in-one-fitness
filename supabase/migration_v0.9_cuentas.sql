-- ============================================================================
-- v0.9 · Cuentas (correo + Google), respaldo y restauración
-- Ejecutar en Supabase → SQL Editor, DESPUÉS de schema.sql. Es idempotente.
-- ============================================================================

-- 1) Medidas corporales nuevas en body_metrics
alter table body_metrics add column if not exists neck_cm      double precision;
alter table body_metrics add column if not exists shoulders_cm double precision;
alter table body_metrics add column if not exists forearm_cm   double precision;
alter table body_metrics add column if not exists calf_cm      double precision;

-- 2) Vínculo cuenta -> id de datos
--    Una cuenta posee un único id de datos (el device_id con el que se subió todo).
--    Solo se escribe mediante link_account(); el usuario solo puede LEER su fila.
create table if not exists account_links (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data_id    text not null,
  created_at timestamptz default now()
);

alter table account_links enable row level security;
drop policy if exists "account_links_owner_select" on account_links;
create policy "account_links_owner_select" on account_links
  for select to authenticated
  using (user_id = auth.uid());

create or replace function link_account(p_device_id text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_data_id text;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  if p_device_id is null or length(p_device_id) < 16 then
    raise exception 'invalid_device_id';
  end if;

  insert into account_links (user_id, data_id)
  values (auth.uid(), p_device_id)
  on conflict (user_id) do nothing;

  select data_id into v_data_id from account_links where user_id = auth.uid();
  return v_data_id;
end;
$$;

revoke all on function link_account(text) from public, anon;
grant execute on function link_account(text) to authenticated;

-- 3) Respaldo del "estado" de la app (ajustes, rutinas propias, plan de comidas...)
create table if not exists app_state_backups (
  device_id  text primary key references devices(device_id) on delete cascade,
  state      jsonb not null,
  updated_at timestamptz default now()
);

alter table app_state_backups enable row level security;
drop policy if exists "app_state_backups_owner_rw" on app_state_backups;
create policy "app_state_backups_owner_rw" on app_state_backups
  for all
  using (device_id = (select app_device_id()))
  with check (device_id = (select app_device_id()));

-- 4) Permisos para el rol `authenticated`.
--    IMPORTANTE: al iniciar sesión, supabase-js deja de usar el rol `anon` y pasa a
--    `authenticated`. schema.sql solo concedía permisos a `anon`, así que sin esto
--    TODA la sincronización fallaría para usuarios con sesión.
grant select, insert, update, delete on
  devices, exercises, workouts, sets, rep_events, body_metrics,
  nutrition_logs, hydration_logs, health_connect_cache, personal_records,
  daily_intelligence, sync_log,
  routines, set_state_tags, set_recordings, foods, supplement_logs,
  periodization_cycles, weekly_meal_plan, shopping_list_items,
  local_reminders, muscle_heatmap, calendar_days, planned_sessions,
  app_state_backups
to anon, authenticated;

grant execute on function set_device_context(text) to authenticated;
grant execute on function register_device(text, text, text, text) to authenticated;
grant execute on function app_device_id() to anon, authenticated;
grant usage, select on sequence sync_log_id_seq to authenticated;

-- ----------------------------------------------------------------------------
-- Nota de seguridad: los datos siguen protegidos por el id de datos (como antes);
-- la cuenta solo guarda dónde está ese id y lo entrega a quien inicia sesión.
-- Para aislamiento fuerte por usuario, el siguiente paso es políticas con auth.uid().
-- ----------------------------------------------------------------------------
