-- BINUS Virtual Campus Tour schema (PostgreSQL)
-- Creates the tables once; running it again changes nothing and never deletes data.
-- Then fill them with: npm --prefix api run db:seed   (loads api/db/seed.sql)

CREATE TABLE IF NOT EXISTS campus (
  id   INT  PRIMARY KEY DEFAULT 1 CHECK (id = 1),     -- exactly one row
  name TEXT NOT NULL,
  site TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS floors (
  id                TEXT PRIMARY KEY,
  code              TEXT NOT NULL,
  name              TEXT NOT NULL,
  short_label       TEXT NOT NULL,
  sort_order        INT  NOT NULL DEFAULT 0,
  plan_image        TEXT NOT NULL,
  plan_width        INT  NOT NULL,
  plan_height       INT  NOT NULL,
  entry_location_id TEXT
);

CREATE TABLE IF NOT EXISTS locations (
  id           TEXT PRIMARY KEY,                 -- context identifier, e.g. L12
  code         TEXT NOT NULL,                    -- code on the floor plan, e.g. L.1.2
  floor_id     TEXT NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  summary      TEXT NOT NULL,
  media        JSONB NOT NULL,                   -- {type: video|photo, src, poster}
  plan_x       NUMERIC(5,2) NOT NULL,            -- pin position on plan, percent
  plan_y       NUMERIC(5,2) NOT NULL,
  initial_view JSONB NOT NULL,                   -- {u, v} fraction of equirect frame
  plan_up      NUMERIC(6,4),                     -- u value facing the top of the plan (view cone)
  hotspots     JSONB NOT NULL DEFAULT '[]'
);
ALTER TABLE locations ADD COLUMN IF NOT EXISTS plan_up NUMERIC(6,4);
CREATE INDEX IF NOT EXISTS locations_floor_idx ON locations(floor_id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'floors_entry_fk') THEN
    ALTER TABLE floors
      ADD CONSTRAINT floors_entry_fk FOREIGN KEY (entry_location_id)
      REFERENCES locations(id) DEFERRABLE INITIALLY DEFERRED;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS pois (
  id          TEXT PRIMARY KEY,
  location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  category    TEXT NOT NULL,
  description TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS pois_location_idx ON pois(location_id);

CREATE TABLE IF NOT EXISTS campus_knowledge (
  id          SERIAL PRIMARY KEY,
  location_id TEXT REFERENCES locations(id) ON DELETE CASCADE,  -- NULL = applies everywhere
  topic       TEXT NOT NULL,
  content     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS knowledge_location_idx ON campus_knowledge(location_id);
