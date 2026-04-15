-- Phase 0.2: Language as core search feature + country support
-- Adds languages_spoken to providers and preferred_service_language to users

-- Add languages_spoken array to providers (core search field)
ALTER TABLE providers
  ADD COLUMN IF NOT EXISTS languages_spoken text[] NOT NULL DEFAULT '{uk,ru}';

-- Add country to providers (for pan-European expansion)
ALTER TABLE providers
  ADD COLUMN IF NOT EXISTS country text NOT NULL DEFAULT 'DE';

-- Add preferred_service_language to users (what language they want services in)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS preferred_service_language text DEFAULT NULL;

-- Add onboarding_completed flag to users
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS onboarding_completed boolean NOT NULL DEFAULT false;

-- Add country to requests (for pan-European expansion)
ALTER TABLE requests
  ADD COLUMN IF NOT EXISTS country text NOT NULL DEFAULT 'DE';

-- Create GIN index on languages_spoken for fast array search
CREATE INDEX IF NOT EXISTS idx_providers_languages_spoken
  ON providers USING GIN (languages_spoken);

-- Create index on country for fast filtering
CREATE INDEX IF NOT EXISTS idx_providers_country
  ON providers (country);

CREATE INDEX IF NOT EXISTS idx_requests_country
  ON requests (country);

-- Create index on preferred_service_language for matching
CREATE INDEX IF NOT EXISTS idx_users_preferred_service_language
  ON users (preferred_service_language);

-- Composite index for the most common search pattern: country + language
CREATE INDEX IF NOT EXISTS idx_providers_country_languages
  ON providers (country, is_active) INCLUDE (languages_spoken);

-- Update existing providers to have both uk and ru as default languages
-- (since the platform was originally for Ukrainian-speaking users in Germany)
UPDATE providers
SET languages_spoken = '{uk,ru}'
WHERE languages_spoken = '{}' OR languages_spoken IS NULL;

-- Mark existing users as having completed onboarding (they're already active)
UPDATE users
SET onboarding_completed = true
WHERE created_at < NOW();

COMMENT ON COLUMN providers.languages_spoken IS 'Languages the provider speaks (ISO 639-1 codes). Core search field.';
COMMENT ON COLUMN providers.country IS 'Country where the provider operates (ISO 3166-1 alpha-2). Default: DE.';
COMMENT ON COLUMN users.preferred_service_language IS 'What language the user prefers to receive services in (ISO 639-1).';
COMMENT ON COLUMN users.onboarding_completed IS 'Whether the user has completed the onboarding flow.';
