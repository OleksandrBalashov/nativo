-- Pages table for static content management
CREATE TABLE IF NOT EXISTS pages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title_uk TEXT NOT NULL DEFAULT '',
  title_de TEXT NOT NULL DEFAULT '',
  title_ru TEXT NOT NULL DEFAULT '',
  title_en TEXT NOT NULL DEFAULT '',
  content_uk TEXT NOT NULL DEFAULT '',
  content_de TEXT NOT NULL DEFAULT '',
  content_ru TEXT NOT NULL DEFAULT '',
  content_en TEXT NOT NULL DEFAULT '',
  is_published BOOLEAN DEFAULT true,
  updated_at TIMESTAMPTZ DEFAULT now(),
  updated_by UUID REFERENCES auth.users(id)
);

-- RLS
ALTER TABLE pages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read published pages" ON pages
  FOR SELECT USING (is_published = true);

CREATE POLICY "Admins can manage pages" ON pages
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM users WHERE users.id = auth.uid() AND users.is_admin = true));

-- Seed default pages
INSERT INTO pages (slug, title_uk, title_de) VALUES
  ('terms', 'Умови використання', 'Nutzungsbedingungen'),
  ('privacy', 'Політика конфіденційності', 'Datenschutzerklärung'),
  ('impressum', 'Імпресум', 'Impressum'),
  ('datenschutz', 'Захист даних', 'Datenschutz'),
  ('help', 'Допомога', 'Hilfe'),
  ('help-providers', 'Допомога для майстрів', 'Hilfe für Anbieter'),
  ('pricing', 'Тарифи', 'Preise')
ON CONFLICT (slug) DO NOTHING;
