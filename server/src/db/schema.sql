CREATE EXTENSION IF NOT EXISTS postgis;

-- Coverage regions (supports single or multiple geographic zones).
CREATE TABLE IF NOT EXISTS regions (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  bounds GEOMETRY(Polygon, 4326) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS regions_bounds_gix ON regions USING GIST (bounds);

-- Remove older seed names if re-running migration, then seed Nairobi & Thika regions.
DELETE FROM regions WHERE name IN ('Nairobi Pilot Zone', 'Juja & Thika Road Corridor');

INSERT INTO regions (name, bounds)
VALUES
  ('Nairobi Metropolitan Area', ST_MakeEnvelope(36.65, -1.45, 37.10, -1.15, 4326)),
  ('Thika & Thika Road Corridor', ST_MakeEnvelope(36.92, -1.16, 37.16, -0.98, 4326))
ON CONFLICT (name) DO UPDATE SET bounds = EXCLUDED.bounds, is_active = true;

-- Staff accounts only. Reporters never have accounts.
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('moderator', 'security', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Crime reports. Deliberately NO ip address, device id, user id or user agent.
CREATE TABLE IF NOT EXISTS reports (
  id BIGSERIAL PRIMARY KEY,
  incident_type TEXT NOT NULL CHECK (incident_type IN
    ('theft', 'mugging', 'burglary', 'assault', 'vandalism', 'suspicious_activity', 'other')),
  description TEXT CHECK (char_length(description) <= 280),
  location GEOGRAPHY(Point, 4326) NOT NULL,
  region_id INT REFERENCES regions(id) ON DELETE SET NULL,
  occurred_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'flagged', 'verified', 'rejected')),
  risk_score INT NOT NULL DEFAULT 0,
  corroboration_count INT NOT NULL DEFAULT 0,
  flag_reason TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT date_trunc('hour', now()),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (date_trunc('day', now()) + interval '90 days')
);

ALTER TABLE reports ADD COLUMN IF NOT EXISTS region_id INT REFERENCES regions(id) ON DELETE SET NULL;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS risk_score INT NOT NULL DEFAULT 0;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS corroboration_count INT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS reports_location_gix ON reports USING GIST (location);
CREATE INDEX IF NOT EXISTS reports_status_idx ON reports (status, occurred_at);

-- People who want alerts. Never linked to reports.
CREATE TABLE IF NOT EXISTS subscribers (
  id SERIAL PRIMARY KEY,
  channel TEXT NOT NULL CHECK (channel IN ('push', 'sms')),
  fcm_token TEXT,
  phone TEXT,
  location GEOGRAPHY(Point, 4326) NOT NULL,
  radius_m INT NOT NULL DEFAULT 1000 CHECK (radius_m BETWEEN 200 AND 5000),
  max_alerts_per_day INT NOT NULL DEFAULT 5,
  alerts_today INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((channel = 'push' AND fcm_token IS NOT NULL) OR (channel = 'sms' AND phone IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS subscribers_location_gix ON subscribers USING GIST (location);
CREATE UNIQUE INDEX IF NOT EXISTS subscribers_token_uq ON subscribers (fcm_token) WHERE fcm_token IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS subscribers_phone_uq ON subscribers (phone) WHERE phone IS NOT NULL;

-- Audit trail of moderator decisions (moderator id only, never reporter data).
CREATE TABLE IF NOT EXISTS moderation_log (
  id SERIAL PRIMARY KEY,
  report_id BIGINT REFERENCES reports(id) ON DELETE SET NULL,
  moderator_id INT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  rejection_reason TEXT,
  checklist JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE moderation_log ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
ALTER TABLE moderation_log ADD COLUMN IF NOT EXISTS checklist JSONB;