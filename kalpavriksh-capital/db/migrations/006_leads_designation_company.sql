-- Adds the designation and company fields to the leads form. Run once in the Neon SQL editor
-- after 005_leads.sql. Safe to re-run; rows saved before this migration get an empty string.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS designation TEXT NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS company     TEXT NOT NULL DEFAULT '';
