-- Phase 4: European scaling - Multi-currency and verification
-- ============================================================

-- Add currency to providers
ALTER TABLE providers ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'EUR';

-- Add country-specific verification fields
ALTER TABLE providers ADD COLUMN IF NOT EXISTS verification_type TEXT; -- 'gewerbe', 'nip', 'ico', 'kvk', etc.
ALTER TABLE providers ADD COLUMN IF NOT EXISTS verification_number TEXT;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS verification_document_url TEXT;

-- Country-specific legal pages
CREATE TABLE IF NOT EXISTS legal_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country TEXT NOT NULL,
  type TEXT NOT NULL, -- 'terms', 'privacy', 'impressum'
  language TEXT NOT NULL DEFAULT 'en',
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  published_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(country, type, language)
);

-- User consent tracking
CREATE TABLE IF NOT EXISTS user_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  consent_type TEXT NOT NULL, -- 'terms', 'privacy', 'marketing'
  version INTEGER NOT NULL,
  country TEXT NOT NULL,
  consented_at TIMESTAMPTZ DEFAULT NOW(),
  ip_address TEXT,
  UNIQUE(user_id, consent_type, country)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_legal_pages_country ON legal_pages(country, type, language);
CREATE INDEX IF NOT EXISTS idx_user_consents_user ON user_consents(user_id);
CREATE INDEX IF NOT EXISTS idx_providers_currency ON providers(currency);

-- RLS
ALTER TABLE legal_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_consents ENABLE ROW LEVEL SECURITY;

-- Legal pages are public read
CREATE POLICY "Legal pages are public read"
  ON legal_pages FOR SELECT
  USING (true);

-- Users can manage their own consents
CREATE POLICY "Users can manage own consents"
  ON user_consents FOR ALL
  USING (auth.uid() = user_id);
