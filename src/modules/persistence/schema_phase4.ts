// AUTO-GENERADO por scripts/inline-sql.js. NO EDITAR A MANO.
// Re-generar con: node scripts/inline-sql.js
// Origen: src/modules/persistence/schema_phase4.sql
export default `-- ============================================================================
-- Fase 4 (v0.12) - Ejercicios libres
-- Tabla NUEVA y aditiva: no modifica ninguna tabla existente. Idempotente.
-- Guarda lo que el usuario indica (fuente de verdad) con source = 'free_exercise'.
--   - Series con peso/repeticiones ADEMÁS crean filas reales en \`sets\` (workout_id / set_ids)
--     para que historial, volumen, 1RM y récords funcionen igual que siempre.
--   - Tiempo / distancia / rondas viven solo aquí y se suman a XP, rachas y retos.
-- ============================================================================
CREATE TABLE IF NOT EXISTS free_activities (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  name_key      TEXT NOT NULL,                       -- nombre normalizado (autocompletado/plantillas)
  metric        TEXT NOT NULL,                       -- 'strength' | 'duration' | 'distance' | 'rounds'
  minutes       REAL,
  distance_km   REAL,
  rounds        INTEGER,
  sets_count    INTEGER,
  reps          INTEGER,
  weight_kg     REAL,
  effort        TEXT NOT NULL DEFAULT 'moderado',    -- 'suave' | 'moderado' | 'intenso'
  rpe           REAL,
  attribute     TEXT,                                -- 'fuerza' | 'resistencia' | 'movilidad'
  xp            INTEGER NOT NULL DEFAULT 0,          -- XP mostrado al guardar (informativo)
  source        TEXT NOT NULL DEFAULT 'free_exercise',
  workout_id    TEXT,
  exercise_id   TEXT,
  set_ids       TEXT,                                -- JSON: ids de las series creadas (solo 'strength')
  performed_at  INTEGER NOT NULL,
  notes         TEXT,
  deleted_at    INTEGER,                             -- borrado lógico (así también se sincroniza)
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL,
  synced_at     INTEGER
);

CREATE INDEX IF NOT EXISTS idx_free_activities_performed ON free_activities(performed_at);
CREATE INDEX IF NOT EXISTS idx_free_activities_key ON free_activities(name_key);

CREATE TRIGGER IF NOT EXISTS trg_free_activities_upsert
AFTER INSERT ON free_activities
BEGIN
  INSERT INTO sync_queue (table_name, record_id, operation, payload, queued_at, next_retry_at)
  VALUES ('free_activities', NEW.id, 'upsert', NULL, NEW.updated_at, NEW.updated_at);
END;

-- Solo cuando cambia el borrado lógico (marcar synced_at NO vuelve a encolar: evita bucles).
CREATE TRIGGER IF NOT EXISTS trg_free_activities_deleted
AFTER UPDATE OF deleted_at ON free_activities
WHEN NEW.deleted_at IS NOT OLD.deleted_at
BEGIN
  INSERT INTO sync_queue (table_name, record_id, operation, payload, queued_at, next_retry_at)
  VALUES ('free_activities', NEW.id, 'upsert', NULL, NEW.updated_at, NEW.updated_at);
END;
`;
