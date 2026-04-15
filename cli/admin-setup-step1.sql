-- ===========================================
-- STEP 1: Add verification columns to providers
-- ===========================================
-- Run this FIRST in Supabase SQL Editor

-- Add verification fields
ALTER TABLE providers ADD COLUMN IF NOT EXISTS verification_status TEXT DEFAULT 'none';
ALTER TABLE providers ADD COLUMN IF NOT EXISTS gewerbe_url TEXT;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS id_url TEXT;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS verification_submitted_at TIMESTAMPTZ;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS verification_reviewed_at TIMESTAMPTZ;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS verification_rejection_reason TEXT;

-- Verify columns were added
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'providers'
AND column_name IN ('verification_status', 'gewerbe_url', 'id_url');
