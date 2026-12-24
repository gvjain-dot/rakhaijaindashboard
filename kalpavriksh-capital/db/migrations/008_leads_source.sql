-- Records where each lead was captured. Run once in the Neon SQL editor, BEFORE deploying the code that
-- writes these columns. Safe to re-run; rows saved before this migration are labelled 'popup'
-- because the popup was the only lead form until then.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS source     TEXT NOT NULL DEFAULT 'popup';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS utm_source TEXT NOT NULL DEFAULT '';
