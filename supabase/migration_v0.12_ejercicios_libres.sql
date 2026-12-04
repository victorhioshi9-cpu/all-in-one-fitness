-- ============================================================================
-- v0.12 · Ejercicios libres
-- Ejecutar en Supabase → SQL Editor, DESPUÉS de schema.sql y migration_v0.9_cuentas.sql.
-- Es idempotente y solo AÑADE una tabla nueva (no toca ninguna existente).
-- Si no la ejecutas, la app sigue funcionando: los ejercicios libres quedan guardados
-- en el teléfono y se suben cuando la tabla exista.
-- ============================================================================

create table if not exists free_activities (
  id            text primary key,
  device_id     text not null references devices(device_id) on delete cascade,
  name          text not null,
  name_key      text not null,
  metric        text not null check (metric in ('strength','duration','distance','rounds')),
  minutes       double precision,
  distance_km   double precision,
  rounds        int,
  sets_count    int,
  reps          int,
  weight_kg     double precision,
  effort        text not null default 'moderado',
  rpe           double precision,
  attribute     text,
  xp            int not null default 0,
  source        text not null default 'free_exercise',
  workout_id    text,
  exercise_id   text,
  set_ids       text,
  performed_at  timestamptz not null,
  notes         text,
  deleted_at    timestamptz,
  created_at    timestamptz default now(),
  updated_at    timestamptz default now(),
  synced_at     timestamptz default now()
);

create index if not exists idx_free_activities_device_day on free_activities(device_id, performed_at);

alter table free_activities enable row level security;
drop policy if exists "free_activities_owner_rw" on free_activities;
create policy "free_activities_owner_rw" on free_activities
  for all
  using (device_id = (select app_device_id()))
  with check (device_id = (select app_device_id()));

drop trigger if exists trg_free_activities_touch on free_activities;
create trigger trg_free_activities_touch
  before update on free_activities
  for each row execute function touch_updated_at();

grant select, insert, update, delete on free_activities to anon, authenticated;
