-- ============================================================
-- BALANCED SEO SEED: fill missing language combinations
-- Goal: distribute pages proportionally to immigrant community size
--   uk/ru (~70 city-combos) > tr (~60) > ar (~55) > pl/ro > de/en
-- ============================================================

-- ============================================================
-- 1. BELGIUM (BE) — NEW COUNTRY
-- Major immigrant communities: Arabic (~400k), Turkish (~250k),
--   Ukrainian/Russian, Polish, Romanian
-- Cities: Brussels, Antwerp, Ghent, Liège, Charleroi
-- Languages: uk, ru, tr, ar, pl, ro
-- ============================================================
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-be-' || lang.code,
  'BE', city.name, c.id, lang.code,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' (Бельгія) — Nativo'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' (Бельгия) — Nativo'
    WHEN 'tr' THEN city.name || '''de ' || c.name_tr || ' — Nativo'
    WHEN 'ar' THEN c.name_ar || ' في ' || city.name || ' — Nativo'
    WHEN 'pl' THEN c.name_pl || ' w ' || city.name || ' (Belgia) — Nativo'
    WHEN 'ro' THEN c.name_ro || ' în ' || city.name || ' (Belgia) — Nativo'
  END,
  CASE lang.code
    WHEN 'uk' THEN 'Знайдіть «' || c.name_uk || '» в ' || city.name || '. Перевірені майстри на Nativo.'
    WHEN 'ru' THEN 'Найдите «' || c.name_ru || '» в ' || city.name || '. Проверенные мастера на Nativo.'
    WHEN 'tr' THEN city.name || '''de ' || c.name_tr || ' bulun. Nativo''da doğrulanmış uzmanlar.'
    WHEN 'ar' THEN 'ابحث عن ' || c.name_ar || ' في ' || city.name || '. متخصصون موثوقون على Nativo.'
    WHEN 'pl' THEN 'Znajdź ' || c.name_pl || ' w ' || city.name || '. Sprawdzeni specjaliści na Nativo.'
    WHEN 'ro' THEN 'Găsește ' || c.name_ro || ' în ' || city.name || '. Specialiști verificați pe Nativo.'
  END,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name
    WHEN 'tr' THEN city.name || '''de ' || c.name_tr
    WHEN 'ar' THEN c.name_ar || ' في ' || city.name
    WHEN 'pl' THEN c.name_pl || ' w ' || city.name
    WHEN 'ro' THEN c.name_ro || ' în ' || city.name
  END,
  NULL, true
FROM categories c
CROSS JOIN (VALUES ('Brussels'), ('Antwerp'), ('Ghent'), ('Liège'), ('Charleroi')) AS city(name)
CROSS JOIN (VALUES ('uk'), ('ru'), ('tr'), ('ar'), ('pl'), ('ro')) AS lang(code)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- 2. SWEDEN (SE) — NEW COUNTRY
-- Large communities: Turkish (~200k), Ukrainian/Russian, Arabic
-- Cities: Stockholm, Göteborg, Malmö, Uppsala, Västerås
-- Languages: uk, ru, tr, ar
-- ============================================================
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(replace(city.name, ' ', '-'), 'ä', 'ae')) || '-se-' || lang.code,
  'SE', city.name, c.id, lang.code,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' (Швеція) — Nativo'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' (Швеция) — Nativo'
    WHEN 'tr' THEN city.name || '''de ' || c.name_tr || ' — Nativo'
    WHEN 'ar' THEN c.name_ar || ' في ' || city.name || ' — Nativo'
  END,
  CASE lang.code
    WHEN 'uk' THEN 'Знайдіть «' || c.name_uk || '» в ' || city.name || '. Перевірені майстри на Nativo.'
    WHEN 'ru' THEN 'Найдите «' || c.name_ru || '» в ' || city.name || '. Проверенные мастера на Nativo.'
    WHEN 'tr' THEN city.name || '''de ' || c.name_tr || ' bulun. Nativo''da doğrulanmış uzmanlar.'
    WHEN 'ar' THEN 'ابحث عن ' || c.name_ar || ' في ' || city.name || '. متخصصون موثوقون على Nativo.'
  END,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name
    WHEN 'tr' THEN city.name || '''de ' || c.name_tr
    WHEN 'ar' THEN c.name_ar || ' في ' || city.name
  END,
  NULL, true
FROM categories c
CROSS JOIN (VALUES ('Stockholm'), ('Göteborg'), ('Malmö'), ('Uppsala'), ('Västerås')) AS city(name)
CROSS JOIN (VALUES ('uk'), ('ru'), ('tr'), ('ar')) AS lang(code)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- 3. ADD TURKISH (tr) TO EXISTING COUNTRIES WHERE MISSING
-- FR: ~600k Turks | AT: ~250k | GB: ~500k | IT: ~80k | ES: ~60k
-- ============================================================

-- Turkish in France
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-fr-tr',
  'FR', city.name, c.id, 'tr',
  city.name || '''de ' || c.name_tr || ' (Fransa) — Nativo',
  city.name || '''de ' || c.name_tr || ' bulun. Nativo''da doğrulanmış uzmanlar.',
  city.name || '''de ' || c.name_tr,
  NULL, true
FROM categories c
CROSS JOIN (VALUES ('Paris'), ('Lyon'), ('Marseille'), ('Toulouse'), ('Bordeaux')) AS city(name)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- Turkish in Austria
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-at-tr',
  'AT', city.name, c.id, 'tr',
  city.name || '''de ' || c.name_tr || ' (Avusturya) — Nativo',
  city.name || '''de ' || c.name_tr || ' bulun. Nativo''da doğrulanmış uzmanlar.',
  city.name || '''de ' || c.name_tr,
  NULL, true
FROM categories c
CROSS JOIN (VALUES ('Wien'), ('Graz'), ('Linz'), ('Salzburg'), ('Innsbruck')) AS city(name)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- Turkish in Great Britain
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-gb-tr',
  'GB', city.name, c.id, 'tr',
  city.name || '''de ' || c.name_tr || ' (İngiltere) — Nativo',
  city.name || '''de ' || c.name_tr || ' bulun. Nativo''da doğrulanmış uzmanlar.',
  city.name || '''de ' || c.name_tr,
  NULL, true
FROM categories c
CROSS JOIN (VALUES ('London'), ('Manchester'), ('Birmingham'), ('Leeds'), ('Glasgow')) AS city(name)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- Turkish in Italy
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-it-tr',
  'IT', city.name, c.id, 'tr',
  city.name || '''de ' || c.name_tr || ' (İtalya) — Nativo',
  city.name || '''de ' || c.name_tr || ' bulun. Nativo''da doğrulanmış uzmanlar.',
  city.name || '''de ' || c.name_tr,
  NULL, true
FROM categories c
CROSS JOIN (VALUES ('Roma'), ('Milano'), ('Torino'), ('Napoli'), ('Bologna')) AS city(name)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- Turkish in Spain
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-es-tr',
  'ES', city.name, c.id, 'tr',
  city.name || '''de ' || c.name_tr || ' (İspanya) — Nativo',
  city.name || '''de ' || c.name_tr || ' bulun. Nativo''da doğrulanmış uzmanlar.',
  city.name || '''de ' || c.name_tr,
  NULL, true
FROM categories c
CROSS JOIN (VALUES ('Madrid'), ('Barcelona'), ('Valencia'), ('Sevilla'), ('Zaragoza')) AS city(name)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- 4. ADD ARABIC (ar) TO EXISTING COUNTRIES WHERE MISSING
-- CH: ~400k Arabic speakers | AT: ~100k
-- ============================================================

-- Arabic in Switzerland
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(replace(city.name, ' ', '-'), 'ü', 'ue')) || '-ch-ar',
  'CH', city.name, c.id, 'ar',
  c.name_ar || ' في ' || city.name || ' (سويسرا) — Nativo',
  'ابحث عن ' || c.name_ar || ' في ' || city.name || '. متخصصون موثوقون على Nativo.',
  c.name_ar || ' في ' || city.name,
  NULL, true
FROM categories c
CROSS JOIN (VALUES ('Zürich'), ('Bern'), ('Basel'), ('Genf'), ('Lausanne')) AS city(name)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- Arabic in Austria
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-at-ar',
  'AT', city.name, c.id, 'ar',
  c.name_ar || ' في ' || city.name || ' (النمسا) — Nativo',
  'ابحث عن ' || c.name_ar || ' في ' || city.name || '. متخصصون موثوقون على Nativo.',
  c.name_ar || ' في ' || city.name,
  NULL, true
FROM categories c
CROSS JOIN (VALUES ('Wien'), ('Graz'), ('Linz'), ('Salzburg'), ('Innsbruck')) AS city(name)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- 5. ADD UKRAINIAN & RUSSIAN to Denmark (DK) — NEW COUNTRY
-- ~50k Ukrainians post-2022
-- ============================================================
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-dk-' || lang.code,
  'DK', city.name, c.id, lang.code,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' (Данія) — Nativo'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' (Дания) — Nativo'
  END,
  CASE lang.code
    WHEN 'uk' THEN 'Знайдіть «' || c.name_uk || '» в ' || city.name || '. Перевірені майстри на Nativo.'
    WHEN 'ru' THEN 'Найдите «' || c.name_ru || '» в ' || city.name || '. Проверенные мастера на Nativo.'
  END,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name
  END,
  NULL, true
FROM categories c
CROSS JOIN (VALUES ('Kopenhagen'), ('Aarhus'), ('Odense'), ('Aalborg'), ('Esbjerg')) AS city(name)
CROSS JOIN (VALUES ('uk'), ('ru')) AS lang(code)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- Update providers_count for new pages
-- ============================================================
UPDATE seo_landing_pages slp
SET providers_count = (
  SELECT COUNT(*) FROM providers p
  WHERE p.category_id = slp.category_id AND p.is_active = true
)
WHERE slp.providers_count = 0 AND slp.category_id IS NOT NULL;
