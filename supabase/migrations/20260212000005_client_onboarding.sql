-- Phase 1.3: Client Onboarding
-- Adds preferred_categories to users table for personalized experience

ALTER TABLE users ADD COLUMN IF NOT EXISTS preferred_categories integer[] DEFAULT '{}';
