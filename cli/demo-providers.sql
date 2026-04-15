-- ===========================================
-- DEMO PROVIDERS FOR TESTING
-- ===========================================
-- Run this AFTER running migrations.sql and seed.sql
-- This script creates demo data directly in the database

-- First, ensure categories exist
INSERT INTO categories (slug, name_uk, name_ru, name_de, icon, sort_order, is_active) VALUES
  ('cleaning', 'Прибирання', 'Уборка', 'Reinigung', '🧹', 1, true),
  ('repair', 'Ремонт', 'Ремонт', 'Reparatur', '🔧', 2, true),
  ('moving', 'Переїзд', 'Переезд', 'Umzug', '📦', 3, true),
  ('plumbing', 'Сантехніка', 'Сантехника', 'Sanitär', '🚿', 4, true),
  ('electrical', 'Електрика', 'Электрика', 'Elektrik', '⚡', 5, true),
  ('painting', 'Малярні роботи', 'Малярные работы', 'Malerarbeiten', '🎨', 6, true),
  ('translation', 'Переклад', 'Перевод', 'Übersetzung', '📝', 7, true),
  ('beauty', 'Краса', 'Красота', 'Schönheit', '💇', 8, true),
  ('it', 'IT послуги', 'IT услуги', 'IT-Dienstleistungen', '💻', 9, true),
  ('tutoring', 'Репетиторство', 'Репетиторство', 'Nachhilfe', '📚', 10, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk,
  name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de,
  icon = EXCLUDED.icon,
  sort_order = EXCLUDED.sort_order,
  is_active = EXCLUDED.is_active;

-- Create demo providers using existing users from auth.users
-- This requires at least one registered user
DO $$
DECLARE
  user_record RECORD;
  new_user_id UUID;
  cat_cleaning_id INTEGER;
  cat_repair_id INTEGER;
  cat_moving_id INTEGER;
  cat_it_id INTEGER;
  cat_translation_id INTEGER;
  cat_beauty_id INTEGER;
  cat_tutoring_id INTEGER;
  demo_count INTEGER := 0;
BEGIN
  -- Get category IDs
  SELECT id INTO cat_cleaning_id FROM categories WHERE slug = 'cleaning';
  SELECT id INTO cat_repair_id FROM categories WHERE slug = 'repair';
  SELECT id INTO cat_moving_id FROM categories WHERE slug = 'moving';
  SELECT id INTO cat_it_id FROM categories WHERE slug = 'it';
  SELECT id INTO cat_translation_id FROM categories WHERE slug = 'translation';
  SELECT id INTO cat_beauty_id FROM categories WHERE slug = 'beauty';
  SELECT id INTO cat_tutoring_id FROM categories WHERE slug = 'tutoring';

  -- Check for existing users in auth.users
  FOR user_record IN
    SELECT au.id, au.email
    FROM auth.users au
    LEFT JOIN providers p ON p.user_id = au.id
    WHERE p.id IS NULL -- Only users who are not already providers
    LIMIT 7
  LOOP
    -- Ensure user exists in public.users
    INSERT INTO users (id, email, full_name, phone, city, language, is_provider)
    VALUES (
      user_record.id,
      user_record.email,
      'Demo User ' || (demo_count + 1),
      '+4915' || LPAD((random() * 99999999)::INTEGER::TEXT, 8, '0'),
      CASE demo_count
        WHEN 0 THEN 'Berlin'
        WHEN 1 THEN 'München'
        WHEN 2 THEN 'Hamburg'
        WHEN 3 THEN 'Frankfurt'
        WHEN 4 THEN 'Köln'
        WHEN 5 THEN 'Düsseldorf'
        ELSE 'Stuttgart'
      END,
      'uk',
      true
    )
    ON CONFLICT (id) DO UPDATE SET
      is_provider = true,
      city = EXCLUDED.city;

    -- Create provider based on demo_count
    CASE demo_count
      WHEN 0 THEN
        INSERT INTO providers (user_id, category_id, title, description, city, price_from, price_to, is_verified, is_active, has_gewerbe, rating, reviews_count)
        VALUES (user_record.id, cat_cleaning_id, 'Прибирання квартир та офісів', 'Якісне прибирання з використанням професійних засобів. Працюю у всіх районах Берліна. Великий досвід роботи.', 'Berlin', 25, 60, true, true, true, 4.9, 25);
      WHEN 1 THEN
        INSERT INTO providers (user_id, category_id, title, description, city, price_from, price_to, is_verified, is_active, has_gewerbe, rating, reviews_count)
        VALUES (user_record.id, cat_repair_id, 'Ремонт квартир під ключ', 'Всі види ремонтних робіт: сантехніка, електрика, меблі. Гарантія на всі роботи.', 'München', 30, 80, true, true, true, 4.7, 18);
      WHEN 2 THEN
        INSERT INTO providers (user_id, category_id, title, description, city, price_from, price_to, is_verified, is_active, has_gewerbe, rating, reviews_count)
        VALUES (user_record.id, cat_moving_id, 'Переїзди та перевезення', 'Швидкі переїзди з власним транспортом. Бережне ставлення до речей. Весь Гамбург та околиці.', 'Hamburg', 50, 150, true, true, true, 4.8, 32);
      WHEN 3 THEN
        INSERT INTO providers (user_id, category_id, title, description, city, price_from, price_to, is_verified, is_active, has_gewerbe, rating, reviews_count)
        VALUES (user_record.id, cat_it_id, 'IT консультації та підтримка', 'Налаштування комп''ютерів, мереж, допомога з програмами. Віддалена та виїзна підтримка.', 'Frankfurt', 40, 100, true, true, false, 4.6, 15);
      WHEN 4 THEN
        INSERT INTO providers (user_id, category_id, title, description, city, price_from, price_to, is_verified, is_active, has_gewerbe, rating, reviews_count)
        VALUES (user_record.id, cat_translation_id, 'Переклади документів', 'Переклад з/на німецьку, українську, російську. Офіційне завірення. Терміновий переклад.', 'Köln', 25, 75, true, true, true, 5.0, 45);
      WHEN 5 THEN
        INSERT INTO providers (user_id, category_id, title, description, city, price_from, price_to, is_verified, is_active, has_gewerbe, rating, reviews_count)
        VALUES (user_record.id, cat_beauty_id, 'Перукарські послуги', 'Стрижки, фарбування, укладки. Працюю вдома та з виїздом до клієнта.', 'Düsseldorf', 20, 80, true, true, true, 4.8, 28);
      WHEN 6 THEN
        INSERT INTO providers (user_id, category_id, title, description, city, price_from, price_to, is_verified, is_active, has_gewerbe, rating, reviews_count)
        VALUES (user_record.id, cat_tutoring_id, 'Репетитор з німецької', 'Підготовка до іспитів A1-C1. Індивідуальний підхід. Онлайн та офлайн заняття.', 'Stuttgart', 25, 50, true, true, false, 4.9, 22);
      ELSE
        NULL;
    END CASE;

    demo_count := demo_count + 1;
    RAISE NOTICE 'Created demo provider % for user %', demo_count, user_record.email;
  END LOOP;

  IF demo_count = 0 THEN
    RAISE NOTICE '⚠️ No users found in auth.users. Please register at least one user through the app first!';
    RAISE NOTICE 'Steps: 1. Go to /register, 2. Create accounts, 3. Run this script again';
  ELSE
    RAISE NOTICE '✅ Created % demo provider(s)', demo_count;
  END IF;
END $$;

-- Show created providers
SELECT
  p.title,
  p.city,
  p.rating,
  c.name_uk as category,
  u.email
FROM providers p
JOIN categories c ON c.id = p.category_id
JOIN users u ON u.id = p.user_id
ORDER BY p.rating DESC;
