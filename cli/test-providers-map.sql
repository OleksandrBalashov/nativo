-- ===========================================
-- TEST PROVIDERS FOR MAP TESTING
-- ===========================================
-- Creates 30+ test providers across German cities
-- Run in Supabase SQL Editor

-- Ensure categories exist
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, sort_order, is_active) VALUES
  ('cleaning', 'Прибирання', 'Уборка', 'Reinigung', 'Cleaning', '🧹', 1, true),
  ('repair', 'Ремонт', 'Ремонт', 'Reparatur', 'Repair', '🔧', 2, true),
  ('moving', 'Переїзд', 'Переезд', 'Umzug', 'Moving', '📦', 3, true),
  ('plumbing', 'Сантехніка', 'Сантехника', 'Sanitär', 'Plumbing', '🚿', 4, true),
  ('electrical', 'Електрика', 'Электрика', 'Elektrik', 'Electrical', '⚡', 5, true),
  ('painting', 'Малярні роботи', 'Малярные работы', 'Malerarbeiten', 'Painting', '🎨', 6, true),
  ('translation', 'Переклад', 'Перевод', 'Übersetzung', 'Translation', '📝', 7, true),
  ('beauty', 'Краса', 'Красота', 'Schönheit', 'Beauty', '💇', 8, true),
  ('it', 'IT послуги', 'IT услуги', 'IT-Dienstleistungen', 'IT Services', '💻', 9, true),
  ('tutoring', 'Репетиторство', 'Репетиторство', 'Nachhilfe', 'Tutoring', '📚', 10, true)
ON CONFLICT (slug) DO NOTHING;

-- Create test users and providers
DO $$
DECLARE
  cat_ids RECORD;
  uid UUID;
  cities TEXT[] := ARRAY[
    'Berlin', 'Berlin', 'Berlin', 'Berlin', 'Berlin',
    'München', 'München', 'München',
    'Hamburg', 'Hamburg', 'Hamburg',
    'Frankfurt', 'Frankfurt',
    'Köln', 'Köln', 'Köln',
    'Düsseldorf', 'Düsseldorf',
    'Stuttgart', 'Stuttgart',
    'Leipzig', 'Leipzig',
    'Dresden', 'Dresden',
    'Hannover',
    'Nürnberg',
    'Bremen',
    'Dortmund',
    'Essen',
    'Bonn',
    'Mannheim',
    'Augsburg',
    'Karlsruhe',
    'Freiburg',
    'Münster'
  ];
  names TEXT[] := ARRAY[
    'Олена Коваленко', 'Андрій Шевченко', 'Марія Петренко', 'Ігор Бондаренко', 'Тетяна Мельник',
    'Наталія Кравченко', 'Олексій Ткаченко', 'Вікторія Бойко',
    'Дмитро Лисенко', 'Оксана Марченко', 'Юрій Гончаренко',
    'Ірина Савченко', 'Василь Руденко',
    'Катерина Поліщук', 'Сергій Кузьменко', 'Лариса Ковальчук',
    'Анна Павленко', 'Микола Олійник',
    'Людмила Шевчук', 'Роман Захарченко',
    'Тарас Мороз', 'Галина Ніколаєнко',
    'Олег Сидоренко', 'Світлана Волошин',
    'Максим Тимошенко',
    'Яна Левченко',
    'Павло Гриценко',
    'Валентина Козак',
    'Богдан Черненко',
    'Зоя Клименко',
    'Артем Романенко',
    'Надія Федорченко',
    'Євген Дорошенко',
    'Аліна Приходько',
    'Степан Мазуренко'
  ];
  titles TEXT[] := ARRAY[
    'Прибирання квартир та офісів', 'Ремонт побутової техніки', 'Переклади документів (DE/UK/RU)', 'Сантехнік — все вирішу', 'Репетитор з математики',
    'Перукарські послуги', 'IT підтримка та ремонт ПК', 'Прибирання після ремонту',
    'Переїзди по Гамбургу', 'Малярні та штукатурні роботи', 'Електрик — монтаж та ремонт',
    'Переклад для Jobcenter / Amt', 'Ремонт квартир під ключ',
    'Перукар (стрижки, фарбування)', 'Прибирання квартир', 'Репетитор з німецької (A1-C1)',
    'Переїзди та вантажні перевезення', 'IT консультації та налаштування',
    'Ремонт сантехніки', 'Малярні роботи та шпалери',
    'Прибирання будинків та квартир', 'Юридичний переклад',
    'Електромонтажні роботи', 'Стилістка та візажистка',
    'Переїзди з транспортом',
    'Ремонт меблів та збірка IKEA',
    'Прибирання офісів та магазинів',
    'Репетитор з англійської',
    'Встановлення побутової техніки',
    'Догляд за садом та ландшафт',
    'Веб-розробка та дизайн сайтів',
    'Переклад медичних документів',
    'Складання меблів та ремонт',
    'Манікюр та педикюр',
    'Ремонт електроніки'
  ];
  cat_slugs TEXT[] := ARRAY[
    'cleaning', 'repair', 'translation', 'plumbing', 'tutoring',
    'beauty', 'it', 'cleaning',
    'moving', 'painting', 'electrical',
    'translation', 'repair',
    'beauty', 'cleaning', 'tutoring',
    'moving', 'it',
    'plumbing', 'painting',
    'cleaning', 'translation',
    'electrical', 'beauty',
    'moving',
    'repair',
    'cleaning',
    'tutoring',
    'repair',
    'cleaning',
    'it',
    'translation',
    'repair',
    'beauty',
    'repair'
  ];
  ratings NUMERIC[] := ARRAY[
    4.9, 4.7, 5.0, 4.5, 4.8,
    4.8, 4.6, 4.4,
    4.8, 4.7, 4.9,
    5.0, 4.6,
    4.7, 4.3, 4.9,
    4.5, 4.8,
    4.6, 4.4,
    4.7, 4.9,
    4.8, 4.5,
    4.6,
    4.7,
    4.3,
    4.8,
    4.5,
    4.2,
    4.9,
    4.7,
    4.4,
    4.6,
    4.3
  ];
  review_counts INTEGER[] := ARRAY[
    25, 18, 45, 12, 22,
    28, 15, 8,
    32, 20, 35,
    42, 14,
    19, 10, 38,
    16, 21,
    11, 7,
    17, 30,
    24, 13,
    9,
    16,
    6,
    27,
    11,
    5,
    33,
    23,
    8,
    15,
    7
  ];
  i INTEGER;
  cat_id INTEGER;
BEGIN
  FOR i IN 1..array_length(names, 1) LOOP
    uid := gen_random_uuid();

    -- Create test user
    INSERT INTO users (id, email, full_name, phone, city, language, is_provider)
    VALUES (
      uid,
      'test.provider.' || i || '@nativo.test',
      names[i],
      '+4915' || LPAD((random() * 99999999)::INTEGER::TEXT, 8, '0'),
      cities[i],
      'uk',
      true
    )
    ON CONFLICT (id) DO NOTHING;

    -- Get category ID
    SELECT id INTO cat_id FROM categories WHERE slug = cat_slugs[i];

    -- Create provider
    INSERT INTO providers (user_id, category_id, title, description, city, price_from, price_to, is_verified, is_active, has_gewerbe, rating, reviews_count)
    VALUES (
      uid,
      cat_id,
      titles[i],
      'Професійні послуги з великим досвідом. Працюю в ' || cities[i] || ' та околицях.',
      cities[i],
      15 + (random() * 35)::INTEGER,
      50 + (random() * 100)::INTEGER,
      random() > 0.3,
      true,
      random() > 0.4,
      ratings[i],
      review_counts[i]
    )
    ON CONFLICT DO NOTHING;
  END LOOP;

  RAISE NOTICE '✅ Created 35 test providers across German cities';
END $$;

-- Show result
SELECT p.city, COUNT(*) as count, ROUND(AVG(p.rating), 1) as avg_rating
FROM providers p
WHERE p.is_active = true
GROUP BY p.city
ORDER BY count DESC;
