-- Money Challenge "Wealth Blueprint" registrations. Run once in the Neon SQL editor. Safe to re-run.
-- zoho_* columns are reserved for the Zoho CRM sync (pending / synced / failed).
CREATE TABLE IF NOT EXISTS wealth_blueprint_registrations (
  id                 SERIAL PRIMARY KEY,
  full_name          TEXT NOT NULL,
  email              TEXT NOT NULL,
  country_code       TEXT NOT NULL,
  phone              TEXT NOT NULL,
  marketing_consent  BOOLEAN NOT NULL DEFAULT FALSE,
  lucky_draw         BOOLEAN NOT NULL DEFAULT FALSE,
  campaign_id        TEXT NOT NULL DEFAULT 'great-money-challenge',
  lead_source        TEXT NOT NULL DEFAULT 'Great Money Challenge',
  attribution        JSONB NOT NULL DEFAULT '{}'::jsonb,
  zoho_status        TEXT NOT NULL DEFAULT 'pending',
  zoho_id            TEXT,
  zoho_error         TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS wealth_blueprint_created_at_idx ON wealth_blueprint_registrations (created_at DESC);
