-- Feature 1.1: Multilingual Provider Profiles
-- Add description_translations JSONB column to store pre-translated text
-- Structure: { "en": "...", "uk": "...", "ru": "...", "de": "..." }

ALTER TABLE providers
  ADD COLUMN IF NOT EXISTS description_translations JSONB DEFAULT '{}'::jsonb;

-- Index for faster JSONB queries
CREATE INDEX IF NOT EXISTS providers_description_translations_idx
  ON providers USING gin (description_translations);

-- Comment for documentation
COMMENT ON COLUMN providers.description_translations IS
  'Pre-translated provider description in supported languages. Keys: en, uk, ru, de.';
