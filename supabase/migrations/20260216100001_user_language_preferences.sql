-- Add native_languages and additional_languages to users table
-- Supports multi-language selection during onboarding

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS native_languages text[] NOT NULL DEFAULT '{}';
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS additional_languages text[] NOT NULL DEFAULT '{}';

-- GIN indexes for fast array overlap queries
CREATE INDEX IF NOT EXISTS idx_users_native_languages
  ON users USING GIN (native_languages);
CREATE INDEX IF NOT EXISTS idx_users_additional_languages
  ON users USING GIN (additional_languages);

-- Migrate existing preferred_service_language data into native_languages
-- For users who already completed onboarding with a single preferred language
UPDATE users
SET native_languages = ARRAY[preferred_service_language]
WHERE preferred_service_language IS NOT NULL
  AND preferred_service_language <> ''
  AND native_languages = '{}';

COMMENT ON COLUMN users.native_languages IS 'User native/mother tongue languages (ISO 639-1 codes). Multiple allowed.';
COMMENT ON COLUMN users.additional_languages IS 'Additional languages the user speaks/understands (ISO 639-1 codes). Non-native.';
