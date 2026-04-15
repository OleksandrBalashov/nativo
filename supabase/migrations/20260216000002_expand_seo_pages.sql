-- ============================================================
-- EXPANDED SEO LANDING PAGES
-- Covers: Germany (15 cities), Austria (5), Poland (5), Czech Republic (3)
-- Languages: uk (Ukrainian), ru (Russian), de (German)
-- ============================================================

-- Germany: top 15 cities × subcategories × 3 languages
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(replace(city.name, ' ', '-'), 'ü', 'ue')) || '-' || lang.code,
  'DE',
  city.name,
  c.id,
  lang.code,
  -- title
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' — Nativo'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' — Nativo'
    WHEN 'de' THEN c.name_de || ' in ' || city.name || ' — Nativo'
  END,
  -- meta_description
  CASE lang.code
    WHEN 'uk' THEN 'Знайдіть перевіреного спеціаліста «' || c.name_uk || '» в ' || city.name || '. Рейтинги, відгуки та безпечна оплата на Nativo.'
    WHEN 'ru' THEN 'Найдите проверенного специалиста «' || c.name_ru || '» в ' || city.name || '. Рейтинги, отзывы и безопасная оплата на Nativo.'
    WHEN 'de' THEN 'Finden Sie einen verifizierten Experten für ' || c.name_de || ' in ' || city.name || '. Bewertungen und sichere Zahlung auf Nativo.'
  END,
  -- h1
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name
    WHEN 'de' THEN c.name_de || ' in ' || city.name
  END,
  -- content
  CASE lang.code
    WHEN 'uk' THEN '<p>Шукаєте спеціаліста з послуг «' || c.name_uk || '» в ' || city.name || '? На Nativo ви знайдете перевірених майстрів, які говорять вашою мовою. Порівняйте рейтинги, прочитайте відгуки та зв''яжіться напряму.</p>'
    WHEN 'ru' THEN '<p>Ищете специалиста по услугам «' || c.name_ru || '» в ' || city.name || '? На Nativo вы найдёте проверенных мастеров, которые говорят на вашем языке. Сравните рейтинги, прочитайте отзывы и свяжитесь напрямую.</p>'
    WHEN 'de' THEN '<p>Sie suchen einen Experten für ' || c.name_de || ' in ' || city.name || '? Auf Nativo finden Sie verifizierte Fachleute, die Ihre Sprache sprechen. Vergleichen Sie Bewertungen und kontaktieren Sie direkt.</p>'
  END,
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
AND c.is_active = true
ON CONFLICT (slug) DO NOTHING;

-- Austria: top 5 cities × subcategories × 3 languages
INSERT INTO seo_landing_pages (slug, country, city, category_id, language, title, meta_description, h1, content, is_published)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-' || city.country_code || '-' || lang.code,
  city.country_code,
  city.name,
  c.id,
  lang.code,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name || ' — Nativo'
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name || ' — Nativo'
    WHEN 'de' THEN c.name_de || ' in ' || city.name || ' — Nativo'
  END,
  CASE lang.code
    WHEN 'uk' THEN 'Знайдіть спеціаліста «' || c.name_uk || '» в ' || city.name || ', ' || city.country_label || '. Nativo — перевірені майстри вашою мовою.'
    WHEN 'ru' THEN 'Найдите специалиста «' || c.name_ru || '» в ' || city.name || ', ' || city.country_label || '. Nativo — проверенные мастера на вашем языке.'
    WHEN 'de' THEN 'Finden Sie einen Experten für ' || c.name_de || ' in ' || city.name || ', ' || city.country_label || '. Nativo — verifizierte Fachleute.'
  END,
  CASE lang.code
    WHEN 'uk' THEN c.name_uk || ' в ' || city.name
    WHEN 'ru' THEN c.name_ru || ' в ' || city.name
    WHEN 'de' THEN c.name_de || ' in ' || city.name
  END,
  CASE lang.code
    WHEN 'uk' THEN '<p>Шукаєте «' || c.name_uk || '» в ' || city.name || ' (' || city.country_label || ')? На Nativo — перевірені майстри з рейтингами та відгуками.</p>'
    WHEN 'ru' THEN '<p>Ищете «' || c.name_ru || '» в ' || city.name || ' (' || city.country_label || ')? На Nativo — проверенные мастера с рейтингами и отзывами.</p>'
    WHEN 'de' THEN '<p>Sie suchen ' || c.name_de || ' in ' || city.name || ' (' || city.country_label || ')? Auf Nativo finden Sie verifizierte Fachleute mit Bewertungen.</p>'
  END,
  true
FROM categories c
CROSS JOIN (
  VALUES
    ('Wien', 'AT', 'Österreich'),
    ('Graz', 'AT', 'Österreich'),
    ('Linz', 'AT', 'Österreich'),
    ('Salzburg', 'AT', 'Österreich'),
    ('Innsbruck', 'AT', 'Österreich')
) AS city(name, country_code, country_label)
CROSS JOIN (VALUES ('uk'), ('ru'), ('de')) AS lang(code)
WHERE c.parent_id IS NOT NULL
AND c.slug NOT IN ('other', 'other-services')
AND c.is_active = true
ON CONFLICT (slug) DO NOTHING;

-- Poland: top 5 cities × subcategories × 2 languages (uk, ru — largest diaspora)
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
  CASE lang.code
    WHEN 'uk' THEN '<p>Шукаєте «' || c.name_uk || '» в ' || city.name || '? На Nativo ви знайдете перевірених українськомовних майстрів у Польщі.</p>'
    WHEN 'ru' THEN '<p>Ищете «' || c.name_ru || '» в ' || city.name || '? На Nativo вы найдёте проверенных русскоязычных мастеров в Польше.</p>'
  END,
  true
FROM categories c
CROSS JOIN (
  VALUES
    ('Warszawa'), ('Kraków'), ('Wrocław'), ('Gdańsk'), ('Poznań')
) AS city(name)
CROSS JOIN (VALUES ('uk'), ('ru')) AS lang(code)
WHERE c.parent_id IS NOT NULL
AND c.slug NOT IN ('other', 'other-services')
AND c.is_active = true
ON CONFLICT (slug) DO NOTHING;

-- Czech Republic: top 3 cities × subcategories × 2 languages (uk, ru)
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
  CASE lang.code
    WHEN 'uk' THEN '<p>Шукаєте «' || c.name_uk || '» в ' || city.name || '? На Nativo — перевірені майстри вашою мовою в Чехії.</p>'
    WHEN 'ru' THEN '<p>Ищете «' || c.name_ru || '» в ' || city.name || '? На Nativo — проверенные мастера на вашем языке в Чехии.</p>'
  END,
  true
FROM categories c
CROSS JOIN (
  VALUES
    ('Praha'), ('Brno'), ('Ostrava')
) AS city(name)
CROSS JOIN (VALUES ('uk'), ('ru')) AS lang(code)
WHERE c.parent_id IS NOT NULL
AND c.slug NOT IN ('other', 'other-services')
AND c.is_active = true
ON CONFLICT (slug) DO NOTHING;
