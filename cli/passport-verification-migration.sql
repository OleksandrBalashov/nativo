-- Passport-Based Identity Verification Migration
-- Run this in the Supabase SQL Editor (Dashboard > SQL Editor > New Query)

-- Add passport verification fields to providers table
ALTER TABLE providers ADD COLUMN IF NOT EXISTS passport_first_name TEXT;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS passport_last_name TEXT;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS passport_dob DATE;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS passport_number TEXT;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS passport_photo_url TEXT;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS passport_hash TEXT;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS ocr_extracted_text TEXT;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS ocr_match_score SMALLINT;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS ocr_field_scores JSONB DEFAULT '{}'::jsonb;

-- Unique index on passport_hash for duplicate prevention
-- WHERE clause excludes NULLs so providers without passport data are not constrained
CREATE UNIQUE INDEX IF NOT EXISTS idx_providers_passport_hash
ON providers (passport_hash)
WHERE passport_hash IS NOT NULL;

-- Index for faster admin lookup of pending verifications
CREATE INDEX IF NOT EXISTS idx_providers_verification_status
ON providers (verification_status)
WHERE verification_status = 'pending';
