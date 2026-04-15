-- Phase 6: Advanced Features - AI, expanded audiences
-- ====================================================

-- AI category suggestions log
CREATE TABLE IF NOT EXISTS ai_category_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID REFERENCES requests(id) ON DELETE SET NULL,
  input_text TEXT NOT NULL,
  suggested_category_id INTEGER REFERENCES categories(id),
  confidence NUMERIC(3,2),
  accepted BOOLEAN,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Auto-translations for chat messages
ALTER TABLE messages ADD COLUMN IF NOT EXISTS original_language TEXT;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS translations JSONB DEFAULT '{}';

-- Provider profile auto-generated descriptions
ALTER TABLE providers ADD COLUMN IF NOT EXISTS ai_description TEXT;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS ai_description_language TEXT;

-- Smart pricing suggestions
CREATE TABLE IF NOT EXISTS pricing_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id INTEGER NOT NULL REFERENCES categories(id),
  city TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'DE',
  avg_price_from NUMERIC(10,2),
  avg_price_to NUMERIC(10,2),
  median_price NUMERIC(10,2),
  sample_size INTEGER NOT NULL DEFAULT 0,
  calculated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(category_id, city, country)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_ai_suggestions_request ON ai_category_suggestions(request_id);
CREATE INDEX IF NOT EXISTS idx_pricing_suggestions_category_city ON pricing_suggestions(category_id, city, country);

-- RLS
ALTER TABLE ai_category_suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE pricing_suggestions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "AI suggestions public read"
  ON ai_category_suggestions FOR SELECT USING (true);

CREATE POLICY "Pricing suggestions public read"
  ON pricing_suggestions FOR SELECT USING (true);
