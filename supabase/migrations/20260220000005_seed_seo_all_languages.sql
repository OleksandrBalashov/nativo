-- ============================================================
-- FULL SEO SEED: all 8 languages × relevant European cities
-- uk, ru, de, en, pl, tr, ro, ar
-- Audience: all immigrant communities in Europe
-- ============================================================

-- Helper: name column by language code
-- We use: name_uk, name_ru, name_de, name_en, name_pl, name_tr, name_ro, name_ar

-- ============================================================
-- 1. GERMANY (DE) — all 8 languages, 15 cities
-- Largest immigrant communities: uk, ru, tr, ar, pl, ro + de, en
-- ============================================================
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(replace(replace(replace(city.name, ' ', '-'), 'ü', 'ue'), 'ä', 'ae'), 'ö', 'oe')) || '-de-' || lang.code,
  'DE', city.name, c.id, lang.code,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' — Nativo'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' — Nativo'
    WHEN 'de' THEN c.name_de || ' in ' || city.name || ' — Nativo'
    WHEN 'en' THEN c.name_en || ' in ' || city.name || ' — Nativo'
    WHEN 'pl' THEN c.name_pl || ' w ' || city.name || ' — Nativo'
    WHEN 'tr' THEN city.name || '''de ' || c.name_tr || ' — Nativo'
    WHEN 'ro' THEN c.name_ro || ' în ' || city.name || ' — Nativo'
    WHEN 'ar' THEN c.name_ar || ' في ' || city.name || ' — Nativo'
  END,
  CASE lang.code
    WHEN 'uk' THEN 'Знайдіть «' || c.name_uk || '» в ' || city.name || '. Перевірені майстри вашою мовою на Nativo.'
    WHEN 'ru' THEN 'Найдите «' || c.name_ru || '» в ' || city.name || '. Проверенные мастера на вашем языке на Nativo.'
    WHEN 'de' THEN 'Finden Sie ' || c.name_de || ' in ' || city.name || '. Verifizierte Fachleute auf Nativo.'
    WHEN 'en' THEN 'Find ' || c.name_en || ' in ' || city.name || '. Verified specialists on Nativo.'
    WHEN 'pl' THEN 'Znajdź ' || c.name_pl || ' w ' || city.name || '. Sprawdzeni specjaliści na Nativo.'
    WHEN 'tr' THEN city.name || '''de ' || c.name_tr || ' bulun. Nativo''da doğrulanmış uzmanlar.'
    WHEN 'ro' THEN 'Găsește ' || c.name_ro || ' în ' || city.name || '. Specialiști verificați pe Nativo.'
    WHEN 'ar' THEN 'ابحث عن ' || c.name_ar || ' في ' || city.name || '. متخصصون موثوقون على Nativo.'
  END,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name
    WHEN 'de' THEN c.name_de || ' in ' || city.name
    WHEN 'en' THEN c.name_en || ' in ' || city.name
    WHEN 'pl' THEN c.name_pl || ' w ' || city.name
    WHEN 'tr' THEN city.name || '''de ' || c.name_tr
    WHEN 'ro' THEN c.name_ro || ' în ' || city.name
    WHEN 'ar' THEN c.name_ar || ' في ' || city.name
  END,
  NULL, true
FROM categories c
CROSS JOIN (VALUES
  ('Berlin'), ('München'), ('Hamburg'), ('Köln'), ('Frankfurt am Main'),
  ('Stuttgart'), ('Düsseldorf'), ('Dresden'), ('Leipzig'), ('Hannover'),
  ('Dortmund'), ('Essen'), ('Bremen'), ('Nürnberg'), ('Duisburg')
) AS city(name)
CROSS JOIN (VALUES ('uk'), ('ru'), ('de'), ('en'), ('pl'), ('tr'), ('ro'), ('ar')) AS lang(code)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- 2. AUSTRIA (AT) — uk, ru, de, en, pl, ro (main communities)
-- ============================================================
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-at-' || lang.code,
  'AT', city.name, c.id, lang.code,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' (Австрія) — Nativo'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' (Австрия) — Nativo'
    WHEN 'de' THEN c.name_de || ' in ' || city.name || ' (Österreich) — Nativo'
    WHEN 'en' THEN c.name_en || ' in ' || city.name || ', Austria — Nativo'
    WHEN 'pl' THEN c.name_pl || ' w ' || city.name || ' (Austria) — Nativo'
    WHEN 'ro' THEN c.name_ro || ' în ' || city.name || ' (Austria) — Nativo'
  END,
  CASE lang.code
    WHEN 'uk' THEN 'Знайдіть «' || c.name_uk || '» в ' || city.name || ', Австрія. Перевірені майстри на Nativo.'
    WHEN 'ru' THEN 'Найдите «' || c.name_ru || '» в ' || city.name || ', Австрия. Проверенные мастера на Nativo.'
    WHEN 'de' THEN 'Finden Sie ' || c.name_de || ' in ' || city.name || '. Verifizierte Fachleute auf Nativo.'
    WHEN 'en' THEN 'Find ' || c.name_en || ' in ' || city.name || ', Austria. Verified specialists on Nativo.'
    WHEN 'pl' THEN 'Znajdź ' || c.name_pl || ' w ' || city.name || ', Austria. Sprawdzeni specjaliści na Nativo.'
    WHEN 'ro' THEN 'Găsește ' || c.name_ro || ' în ' || city.name || ', Austria. Specialiști verificați pe Nativo.'
  END,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name
    WHEN 'de' THEN c.name_de || ' in ' || city.name
    WHEN 'en' THEN c.name_en || ' in ' || city.name
    WHEN 'pl' THEN c.name_pl || ' w ' || city.name
    WHEN 'ro' THEN c.name_ro || ' în ' || city.name
  END,
  NULL, true
FROM categories c
CROSS JOIN (VALUES ('Wien'), ('Graz'), ('Linz'), ('Salzburg'), ('Innsbruck')) AS city(name)
CROSS JOIN (VALUES ('uk'), ('ru'), ('de'), ('en'), ('pl'), ('ro')) AS lang(code)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- 3. POLAND (PL) — uk, ru, pl, en (large Ukrainian/Russian diaspora)
-- ============================================================
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-pl-' || lang.code,
  'PL', city.name, c.id, lang.code,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' (Польща) — Nativo'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' (Польша) — Nativo'
    WHEN 'pl' THEN c.name_pl || ' w ' || city.name || ' — Nativo'
    WHEN 'en' THEN c.name_en || ' in ' || city.name || ', Poland — Nativo'
  END,
  CASE lang.code
    WHEN 'uk' THEN 'Знайдіть «' || c.name_uk || '» в ' || city.name || ', Польща. Перевірені майстри на Nativo.'
    WHEN 'ru' THEN 'Найдите «' || c.name_ru || '» в ' || city.name || ', Польша. Проверенные мастера на Nativo.'
    WHEN 'pl' THEN 'Znajdź ' || c.name_pl || ' w ' || city.name || '. Sprawdzeni specjaliści na Nativo.'
    WHEN 'en' THEN 'Find ' || c.name_en || ' in ' || city.name || ', Poland. Verified specialists on Nativo.'
  END,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name
    WHEN 'pl' THEN c.name_pl || ' w ' || city.name
    WHEN 'en' THEN c.name_en || ' in ' || city.name
  END,
  NULL, true
FROM categories c
CROSS JOIN (VALUES ('Warszawa'), ('Kraków'), ('Wrocław'), ('Gdańsk'), ('Poznań')) AS city(name)
CROSS JOIN (VALUES ('uk'), ('ru'), ('pl'), ('en')) AS lang(code)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- 4. UK — en, uk, ru, pl, ro, ar (huge diverse migrant population)
-- ============================================================
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-gb-' || lang.code,
  'GB', city.name, c.id, lang.code,
  CASE lang.code
    WHEN 'en' THEN c.name_en || ' in ' || city.name || ' — Nativo'
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' (Великобританія) — Nativo'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' (Великобритания) — Nativo'
    WHEN 'pl' THEN c.name_pl || ' w ' || city.name || ' (Wielka Brytania) — Nativo'
    WHEN 'ro' THEN c.name_ro || ' în ' || city.name || ' (Marea Britanie) — Nativo'
    WHEN 'ar' THEN c.name_ar || ' في ' || city.name || ' — Nativo'
  END,
  CASE lang.code
    WHEN 'en' THEN 'Find ' || c.name_en || ' in ' || city.name || '. Verified specialists on Nativo.'
    WHEN 'uk' THEN 'Знайдіть «' || c.name_uk || '» в ' || city.name || '. Перевірені майстри на Nativo.'
    WHEN 'ru' THEN 'Найдите «' || c.name_ru || '» в ' || city.name || '. Проверенные мастера на Nativo.'
    WHEN 'pl' THEN 'Znajdź ' || c.name_pl || ' w ' || city.name || '. Sprawdzeni specjaliści na Nativo.'
    WHEN 'ro' THEN 'Găsește ' || c.name_ro || ' în ' || city.name || '. Specialiști verificați pe Nativo.'
    WHEN 'ar' THEN 'ابحث عن ' || c.name_ar || ' في ' || city.name || '. متخصصون موثوقون على Nativo.'
  END,
  CASE lang.code
    WHEN 'en' THEN c.name_en || ' in ' || city.name
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name
    WHEN 'pl' THEN c.name_pl || ' w ' || city.name
    WHEN 'ro' THEN c.name_ro || ' în ' || city.name
    WHEN 'ar' THEN c.name_ar || ' في ' || city.name
  END,
  NULL, true
FROM categories c
CROSS JOIN (VALUES ('London'), ('Manchester'), ('Birmingham'), ('Leeds'), ('Glasgow')) AS city(name)
CROSS JOIN (VALUES ('en'), ('uk'), ('ru'), ('pl'), ('ro'), ('ar')) AS lang(code)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- 5. NETHERLANDS (NL) — en, uk, ru, tr, ar, pl
-- ============================================================
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-nl-' || lang.code,
  'NL', city.name, c.id, lang.code,
  CASE lang.code
    WHEN 'en' THEN c.name_en || ' in ' || city.name || ', Netherlands — Nativo'
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' (Нідерланди) — Nativo'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' (Нидерланды) — Nativo'
    WHEN 'tr' THEN city.name || '''da ' || c.name_tr || ' — Nativo'
    WHEN 'ar' THEN c.name_ar || ' في ' || city.name || ' — Nativo'
    WHEN 'pl' THEN c.name_pl || ' w ' || city.name || ' (Holandia) — Nativo'
  END,
  CASE lang.code
    WHEN 'en' THEN 'Find ' || c.name_en || ' in ' || city.name || '. Verified specialists on Nativo.'
    WHEN 'uk' THEN 'Знайдіть «' || c.name_uk || '» в ' || city.name || '. Перевірені майстри на Nativo.'
    WHEN 'ru' THEN 'Найдите «' || c.name_ru || '» в ' || city.name || '. Проверенные мастера на Nativo.'
    WHEN 'tr' THEN city.name || '''da ' || c.name_tr || ' bulun. Nativo''da doğrulanmış uzmanlar.'
    WHEN 'ar' THEN 'ابحث عن ' || c.name_ar || ' في ' || city.name || '. متخصصون موثوقون على Nativo.'
    WHEN 'pl' THEN 'Znajdź ' || c.name_pl || ' w ' || city.name || '. Sprawdzeni specjaliści na Nativo.'
  END,
  CASE lang.code
    WHEN 'en' THEN c.name_en || ' in ' || city.name
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name
    WHEN 'tr' THEN city.name || '''da ' || c.name_tr
    WHEN 'ar' THEN c.name_ar || ' في ' || city.name
    WHEN 'pl' THEN c.name_pl || ' w ' || city.name
  END,
  NULL, true
FROM categories c
CROSS JOIN (VALUES ('Amsterdam'), ('Rotterdam'), ('Den Haag'), ('Utrecht'), ('Eindhoven')) AS city(name)
CROSS JOIN (VALUES ('en'), ('uk'), ('ru'), ('tr'), ('ar'), ('pl')) AS lang(code)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- 6. ITALY (IT) — uk, ru, ro, ar, en (large Ukrainian + Romanian diaspora)
-- ============================================================
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-it-' || lang.code,
  'IT', city.name, c.id, lang.code,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' (Італія) — Nativo'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' (Италия) — Nativo'
    WHEN 'ro' THEN c.name_ro || ' în ' || city.name || ' (Italia) — Nativo'
    WHEN 'ar' THEN c.name_ar || ' في ' || city.name || ' — Nativo'
    WHEN 'en' THEN c.name_en || ' in ' || city.name || ', Italy — Nativo'
  END,
  CASE lang.code
    WHEN 'uk' THEN 'Знайдіть «' || c.name_uk || '» в ' || city.name || '. Перевірені майстри на Nativo.'
    WHEN 'ru' THEN 'Найдите «' || c.name_ru || '» в ' || city.name || '. Проверенные мастера на Nativo.'
    WHEN 'ro' THEN 'Găsește ' || c.name_ro || ' în ' || city.name || ', Italia. Specialiști verificați pe Nativo.'
    WHEN 'ar' THEN 'ابحث عن ' || c.name_ar || ' في ' || city.name || '. متخصصون موثوقون على Nativo.'
    WHEN 'en' THEN 'Find ' || c.name_en || ' in ' || city.name || ', Italy. Verified specialists on Nativo.'
  END,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name
    WHEN 'ro' THEN c.name_ro || ' în ' || city.name
    WHEN 'ar' THEN c.name_ar || ' في ' || city.name
    WHEN 'en' THEN c.name_en || ' in ' || city.name
  END,
  NULL, true
FROM categories c
CROSS JOIN (VALUES ('Roma'), ('Milano'), ('Torino'), ('Napoli'), ('Bologna')) AS city(name)
CROSS JOIN (VALUES ('uk'), ('ru'), ('ro'), ('ar'), ('en')) AS lang(code)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- 7. SPAIN (ES) — uk, ru, ro, ar, en (large Romanian + Arabic diaspora)
-- ============================================================
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-es-' || lang.code,
  'ES', city.name, c.id, lang.code,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' (Іспанія) — Nativo'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' (Испания) — Nativo'
    WHEN 'ro' THEN c.name_ro || ' în ' || city.name || ' (Spania) — Nativo'
    WHEN 'ar' THEN c.name_ar || ' في ' || city.name || ' — Nativo'
    WHEN 'en' THEN c.name_en || ' in ' || city.name || ', Spain — Nativo'
  END,
  CASE lang.code
    WHEN 'uk' THEN 'Знайдіть «' || c.name_uk || '» в ' || city.name || '. Перевірені майстри на Nativo.'
    WHEN 'ru' THEN 'Найдите «' || c.name_ru || '» в ' || city.name || '. Проверенные мастера на Nativo.'
    WHEN 'ro' THEN 'Găsește ' || c.name_ro || ' în ' || city.name || ', Spania. Specialiști verificați pe Nativo.'
    WHEN 'ar' THEN 'ابحث عن ' || c.name_ar || ' في ' || city.name || '. متخصصون موثوقون على Nativo.'
    WHEN 'en' THEN 'Find ' || c.name_en || ' in ' || city.name || ', Spain. Verified specialists on Nativo.'
  END,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name
    WHEN 'ro' THEN c.name_ro || ' în ' || city.name
    WHEN 'ar' THEN c.name_ar || ' في ' || city.name
    WHEN 'en' THEN c.name_en || ' in ' || city.name
  END,
  NULL, true
FROM categories c
CROSS JOIN (VALUES ('Madrid'), ('Barcelona'), ('Valencia'), ('Sevilla'), ('Zaragoza')) AS city(name)
CROSS JOIN (VALUES ('uk'), ('ru'), ('ro'), ('ar'), ('en')) AS lang(code)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- 8. FRANCE (FR) — ar, uk, ru, pl, ro, en
-- ============================================================
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-fr-' || lang.code,
  'FR', city.name, c.id, lang.code,
  CASE lang.code
    WHEN 'ar' THEN c.name_ar || ' في ' || city.name || ' — Nativo'
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' (Франція) — Nativo'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' (Франция) — Nativo'
    WHEN 'ro' THEN c.name_ro || ' în ' || city.name || ' (Franța) — Nativo'
    WHEN 'en' THEN c.name_en || ' in ' || city.name || ', France — Nativo'
    WHEN 'pl' THEN c.name_pl || ' w ' || city.name || ' (Francja) — Nativo'
  END,
  CASE lang.code
    WHEN 'ar' THEN 'ابحث عن ' || c.name_ar || ' في ' || city.name || '. متخصصون موثوقون على Nativo.'
    WHEN 'uk' THEN 'Знайдіть «' || c.name_uk || '» в ' || city.name || '. Перевірені майстри на Nativo.'
    WHEN 'ru' THEN 'Найдите «' || c.name_ru || '» в ' || city.name || '. Проверенные мастера на Nativo.'
    WHEN 'ro' THEN 'Găsește ' || c.name_ro || ' în ' || city.name || ', Franța. Specialiști verificați pe Nativo.'
    WHEN 'en' THEN 'Find ' || c.name_en || ' in ' || city.name || ', France. Verified specialists on Nativo.'
    WHEN 'pl' THEN 'Znajdź ' || c.name_pl || ' w ' || city.name || '. Sprawdzeni specjaliści na Nativo.'
  END,
  CASE lang.code
    WHEN 'ar' THEN c.name_ar || ' في ' || city.name
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name
    WHEN 'ro' THEN c.name_ro || ' în ' || city.name
    WHEN 'en' THEN c.name_en || ' in ' || city.name
    WHEN 'pl' THEN c.name_pl || ' w ' || city.name
  END,
  NULL, true
FROM categories c
CROSS JOIN (VALUES ('Paris'), ('Lyon'), ('Marseille'), ('Toulouse'), ('Bordeaux')) AS city(name)
CROSS JOIN (VALUES ('ar'), ('uk'), ('ru'), ('ro'), ('en'), ('pl')) AS lang(code)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- 9. SWITZERLAND (CH) — de, uk, ru, en, tr, pl
-- ============================================================
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-ch-' || lang.code,
  'CH', city.name, c.id, lang.code,
  CASE lang.code
    WHEN 'de' THEN c.name_de || ' in ' || city.name || ' (Schweiz) — Nativo'
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' (Швейцарія) — Nativo'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' (Швейцария) — Nativo'
    WHEN 'en' THEN c.name_en || ' in ' || city.name || ', Switzerland — Nativo'
    WHEN 'tr' THEN city.name || '''de ' || c.name_tr || ' — Nativo'
    WHEN 'pl' THEN c.name_pl || ' w ' || city.name || ' (Szwajcaria) — Nativo'
  END,
  CASE lang.code
    WHEN 'de' THEN 'Finden Sie ' || c.name_de || ' in ' || city.name || '. Verifizierte Fachleute auf Nativo.'
    WHEN 'uk' THEN 'Знайдіть «' || c.name_uk || '» в ' || city.name || '. Перевірені майстри на Nativo.'
    WHEN 'ru' THEN 'Найдите «' || c.name_ru || '» в ' || city.name || '. Проверенные мастера на Nativo.'
    WHEN 'en' THEN 'Find ' || c.name_en || ' in ' || city.name || ', Switzerland. Verified specialists on Nativo.'
    WHEN 'tr' THEN city.name || '''de ' || c.name_tr || ' bulun. Nativo''da doğrulanmış uzmanlar.'
    WHEN 'pl' THEN 'Znajdź ' || c.name_pl || ' w ' || city.name || '. Sprawdzeni specjaliści na Nativo.'
  END,
  CASE lang.code
    WHEN 'de' THEN c.name_de || ' in ' || city.name
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name
    WHEN 'en' THEN c.name_en || ' in ' || city.name
    WHEN 'tr' THEN city.name || '''de ' || c.name_tr
    WHEN 'pl' THEN c.name_pl || ' w ' || city.name
  END,
  NULL, true
FROM categories c
CROSS JOIN (VALUES ('Zürich'), ('Bern'), ('Basel'), ('Genf'), ('Lausanne')) AS city(name)
CROSS JOIN (VALUES ('de'), ('uk'), ('ru'), ('en'), ('tr'), ('pl')) AS lang(code)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- 10. Czech Republic (CZ) — uk, ru, en, pl (top Ukrainian destination)
-- ============================================================
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-cz-' || lang.code,
  'CZ', city.name, c.id, lang.code,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' (Чехія) — Nativo'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' (Чехия) — Nativo'
    WHEN 'en' THEN c.name_en || ' in ' || city.name || ', Czech Republic — Nativo'
    WHEN 'pl' THEN c.name_pl || ' w ' || city.name || ' (Czechy) — Nativo'
  END,
  CASE lang.code
    WHEN 'uk' THEN 'Знайдіть «' || c.name_uk || '» в ' || city.name || ', Чехія. Перевірені майстри на Nativo.'
    WHEN 'ru' THEN 'Найдите «' || c.name_ru || '» в ' || city.name || ', Чехия. Проверенные мастера на Nativo.'
    WHEN 'en' THEN 'Find ' || c.name_en || ' in ' || city.name || '. Verified specialists on Nativo.'
    WHEN 'pl' THEN 'Znajdź ' || c.name_pl || ' w ' || city.name || '. Sprawdzeni specjaliści na Nativo.'
  END,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name
    WHEN 'en' THEN c.name_en || ' in ' || city.name
    WHEN 'pl' THEN c.name_pl || ' w ' || city.name
  END,
  NULL, true
FROM categories c
CROSS JOIN (VALUES ('Praha'), ('Brno'), ('Ostrava'), ('Plzeň'), ('Olomouc')) AS city(name)
CROSS JOIN (VALUES ('uk'), ('ru'), ('en'), ('pl')) AS lang(code)
WHERE c.parent_id IS NOT NULL AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- Update providers_count
UPDATE seo_landing_pages slp
SET providers_count = (
  SELECT COUNT(*) FROM providers p
  WHERE p.category_id = slp.category_id AND p.is_active = true
)
WHERE slp.category_id IS NOT NULL AND slp.providers_count = 0;
