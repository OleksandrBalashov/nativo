-- Seed SEO landing pages: category x city x language combinations
-- These pages target search queries like "сантехник берлин украинский" or "electrician berlin russian"

-- Helper function to generate SEO pages
-- We generate pages for: top 10 German cities x top 15 categories x 2 languages (ru, uk)

INSERT INTO seo_landing_pages (slug, category_id, city, language, title_uk, title_ru, title_de, title_en, description_uk, description_ru, description_de, description_en, is_active)
SELECT
  c.slug || '-' || lower(replace(city.name, ' ', '-')) || '-' || lang.code,
  c.id,
  city.name,
  lang.code,
  -- Ukrainian titles
  c.name_uk || ' в ' || city.name || ' (' || lang.label_uk || ')',
  -- Russian titles
  c.name_ru || ' в ' || city.name || ' (' || lang.label_ru || ')',
  -- German titles
  c.name_de || ' in ' || city.name || ' (' || lang.label_de || ')',
  -- English titles
  c.name_en || ' in ' || city.name || ' (' || lang.label_en || ')',
  -- Ukrainian descriptions
  'Знайдіть перевіреного спеціаліста з категорії «' || c.name_uk || '» в ' || city.name || '. ' || lang.desc_uk,
  -- Russian descriptions
  'Найдите проверенного специалиста из категории «' || c.name_ru || '» в ' || city.name || '. ' || lang.desc_ru,
  -- German descriptions
  'Finden Sie einen verifizierten Experten für «' || c.name_de || '» in ' || city.name || '. ' || lang.desc_de,
  -- English descriptions
  'Find a verified expert for «' || c.name_en || '» in ' || city.name || '. ' || lang.desc_en,
  true
FROM categories c
CROSS JOIN (
  VALUES
    ('Berlin'), ('München'), ('Hamburg'), ('Köln'), ('Frankfurt am Main'),
    ('Stuttgart'), ('Düsseldorf'), ('Dresden'), ('Leipzig'), ('Hannover'),
    ('Dortmund'), ('Essen'), ('Bremen'), ('Nürnberg'), ('Duisburg')
) AS city(name)
CROSS JOIN (
  VALUES
    ('uk',
     'Спілкування українською мовою',
     'Общение на украинском языке',
     'Kommunikation auf Ukrainisch',
     'Communication in Ukrainian',
     'Рейтинги, відгуки та безпечна оплата на Nativo.',
     'Рейтинги, отзывы и безопасная оплата на Nativo.',
     'Bewertungen, Rezensionen und sichere Zahlung auf Nativo.',
     'Ratings, reviews and secure payment on Nativo.'),
    ('ru',
     'Спілкування російською мовою',
     'Общение на русском языке',
     'Kommunikation auf Russisch',
     'Communication in Russian',
     'Рейтинги, відгуки та безпечна оплата на Nativo.',
     'Рейтинги, отзывы и безопасная оплата на Nativo.',
     'Bewertungen, Rezensionen und sichere Zahlung auf Nativo.',
     'Ratings, reviews and secure payment on Nativo.')
) AS lang(code, label_uk, label_ru, label_de, label_en, desc_uk, desc_ru, desc_de, desc_en)
WHERE c.parent_id IS NOT NULL  -- only subcategories, not parent groups
AND c.slug NOT IN ('other')    -- exclude 'other' catch-all
ON CONFLICT (slug) DO NOTHING;
