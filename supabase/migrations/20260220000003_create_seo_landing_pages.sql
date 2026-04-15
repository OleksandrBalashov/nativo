-- ============================================================
-- CREATE seo_landing_pages TABLE (if not yet applied)
-- Run this in Supabase SQL Editor if the table is missing
-- ============================================================

CREATE TABLE IF NOT EXISTS seo_landing_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  country TEXT NOT NULL DEFAULT 'DE',
  city TEXT,
  category_id INTEGER REFERENCES categories(id),
  language TEXT,
  title TEXT NOT NULL DEFAULT '',
  meta_description TEXT,
  h1 TEXT NOT NULL DEFAULT '',
  content TEXT,
  providers_count INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_seo_landing_pages_slug ON seo_landing_pages(slug);
CREATE INDEX IF NOT EXISTS idx_seo_landing_pages_country ON seo_landing_pages(country);
CREATE INDEX IF NOT EXISTS idx_seo_landing_pages_city ON seo_landing_pages(city);
CREATE INDEX IF NOT EXISTS idx_seo_landing_pages_country_city ON seo_landing_pages(country, city);
CREATE INDEX IF NOT EXISTS idx_seo_landing_pages_category_id ON seo_landing_pages(category_id);
CREATE INDEX IF NOT EXISTS idx_seo_landing_pages_is_published ON seo_landing_pages(is_published);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_seo_landing_pages_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_seo_landing_pages_updated_at ON seo_landing_pages;
CREATE TRIGGER trg_seo_landing_pages_updated_at
  BEFORE UPDATE ON seo_landing_pages
  FOR EACH ROW EXECUTE FUNCTION update_seo_landing_pages_updated_at();

-- RLS
ALTER TABLE seo_landing_pages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Published SEO pages are publicly readable" ON seo_landing_pages;
CREATE POLICY "Published SEO pages are publicly readable" ON seo_landing_pages
  FOR SELECT USING (
    is_published = true
    OR EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true)
  );

DROP POLICY IF EXISTS "Admins can manage SEO landing pages" ON seo_landing_pages;
CREATE POLICY "Admins can manage SEO landing pages" ON seo_landing_pages
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true)
  );
