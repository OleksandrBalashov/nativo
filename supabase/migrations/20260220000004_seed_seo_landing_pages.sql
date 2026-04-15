-- ============================================================
-- SEED seo_landing_pages
-- Germany (15 cities) × Austria (5) × Poland (5) × Czech Republic (3)
-- Categories: subcategories only (parent_id IS NOT NULL)
-- Languages: uk, ru, de
-- ============================================================

-- Germany: 15 cities × subcategories × 3 languages
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(replace(replace(city.name, ' ', '-'), 'ü', 'ue'), 'ä', 'ae')) || '-' || lang.code,
  'DE',
  city.name,
  c.id,
  lang.code,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' — Nativo'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' — Nativo'
    WHEN 'de' THEN c.name_de || ' in ' || city.name || ' — Nativo'
  END,
  CASE lang.code
    WHEN 'uk' THEN 'Знайдіть перевіреного спеціаліста «' || c.name_uk || '» в ' || city.name || '. Рейтинги, відгуки та безпечна оплата на Nativo.'
    WHEN 'ru' THEN 'Найдите проверенного специалиста «' || c.name_ru || '» в ' || city.name || '. Рейтинги, отзывы и безопасная оплата на Nativo.'
    WHEN 'de' THEN 'Finden Sie einen verifizierten Experten für ' || c.name_de || ' in ' || city.name || '. Bewertungen und sichere Zahlung auf Nativo.'
  END,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name
    WHEN 'de' THEN c.name_de || ' in ' || city.name
  END,
  NULL,
  true
FROM categories c
CROSS JOIN (
  VALUES
    ('Berlin'), ('München'), ('Hamburg'), ('Köln'), ('Frankfurt am Main'),
    ('Stuttgart'), ('Düsseldorf'), ('Dresden'), ('Leipzig'), ('Hannover'),
    ('Dortmund'), ('Essen'), ('Bremen'), ('Nürnberg'), ('Duisburg')
) AS city(name)
CROSS JOIN (VALUES ('uk'), ('ru'), ('de')) AS lang(code)
WHERE c.parent_id IS NOT NULL
  AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- Austria: 5 cities × subcategories × 3 languages
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-at-' || lang.code,
  'AT',
  city.name,
  c.id,
  lang.code,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' (Австрія) — Nativo'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' (Австрия) — Nativo'
    WHEN 'de' THEN c.name_de || ' in ' || city.name || ' (Österreich) — Nativo'
  END,
  CASE lang.code
    WHEN 'uk' THEN 'Знайдіть спеціаліста «' || c.name_uk || '» в ' || city.name || '. Nativo — перевірені майстри вашою мовою.'
    WHEN 'ru' THEN 'Найдите специалиста «' || c.name_ru || '» в ' || city.name || '. Nativo — проверенные мастера на вашем языке.'
    WHEN 'de' THEN 'Finden Sie einen Experten für ' || c.name_de || ' in ' || city.name || '. Nativo — verifizierte Fachleute.'
  END,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name
    WHEN 'de' THEN c.name_de || ' in ' || city.name
  END,
  NULL,
  true
FROM categories c
CROSS JOIN (
  VALUES ('Wien'), ('Graz'), ('Linz'), ('Salzburg'), ('Innsbruck')
) AS city(name)
CROSS JOIN (VALUES ('uk'), ('ru'), ('de')) AS lang(code)
WHERE c.parent_id IS NOT NULL
  AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- Poland: 5 cities × subcategories × 2 languages (uk, ru)
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-pl-' || lang.code,
  'PL',
  city.name,
  c.id,
  lang.code,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' (Польща) — Nativo'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' (Польша) — Nativo'
  END,
  CASE lang.code
    WHEN 'uk' THEN 'Знайдіть спеціаліста «' || c.name_uk || '» в ' || city.name || ', Польща. Перевірені майстри українською мовою на Nativo.'
    WHEN 'ru' THEN 'Найдите специалиста «' || c.name_ru || '» в ' || city.name || ', Польша. Проверенные мастера на русском языке на Nativo.'
  END,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' (Польща)'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' (Польша)'
  END,
  NULL,
  true
FROM categories c
CROSS JOIN (
  VALUES ('Warszawa'), ('Kraków'), ('Wrocław'), ('Gdańsk'), ('Poznań')
) AS city(name)
CROSS JOIN (VALUES ('uk'), ('ru')) AS lang(code)
WHERE c.parent_id IS NOT NULL
  AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- Czech Republic: 3 cities × subcategories × 2 languages (uk, ru)
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-cz-' || lang.code,
  'CZ',
  city.name,
  c.id,
  lang.code,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' (Чехія) — Nativo'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' (Чехия) — Nativo'
  END,
  CASE lang.code
    WHEN 'uk' THEN 'Знайдіть спеціаліста «' || c.name_uk || '» в ' || city.name || ', Чехія. Перевірені майстри на Nativo.'
    WHEN 'ru' THEN 'Найдите специалиста «' || c.name_ru || '» в ' || city.name || ', Чехия. Проверенные мастера на Nativo.'
  END,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' (Чехія)'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' (Чехия)'
  END,
  NULL,
  true
FROM categories c
CROSS JOIN (
  VALUES ('Praha'), ('Brno'), ('Ostrava')
) AS city(name)
CROSS JOIN (VALUES ('uk'), ('ru')) AS lang(code)
WHERE c.parent_id IS NOT NULL
  AND c.slug NOT IN ('other', 'other-services')
ON CONFLICT (slug) DO NOTHING;

-- Update providers_count for each page
UPDATE seo_landing_pages slp
SET providers_count = (
  SELECT COUNT(*)
  FROM providers p
  WHERE p.category_id = slp.category_id
    AND p.is_active = true
)
WHERE slp.category_id IS NOT NULL;
