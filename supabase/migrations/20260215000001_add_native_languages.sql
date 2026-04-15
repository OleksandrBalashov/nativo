-- Add native_languages column to providers table
-- Separate from languages_spoken (service languages) to distinguish native/mother tongue

ALTER TABLE providers
  ADD COLUMN IF NOT EXISTS native_languages text[] NOT NULL DEFAULT '{}';

COMMENT ON COLUMN providers.native_languages IS 'Native/mother tongue languages of the provider (ISO 639-1 codes). Distinct from languages_spoken which are service languages.';
