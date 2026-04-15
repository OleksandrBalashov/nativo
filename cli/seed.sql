-- Seed data for Nativo
-- Run this in Supabase SQL Editor after migrations.sql

-- Insert categories if they don't exist
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, sort_order, is_active) VALUES
  ('cleaning', 'Прибирання', 'Уборка', 'Reinigung', 'Cleaning', '🧹', 1, true),
  ('plumber', 'Сантехнік', 'Сантехник', 'Klempner', 'Plumbing', '🚿', 2, true),
  ('electrician', 'Електрик', 'Электрик', 'Elektriker', 'Electrical', '⚡', 3, true),
  ('painter', 'Маляр', 'Маляр', 'Maler', 'Painting', '🎨', 4, true),
  ('moving', 'Переїзд', 'Переезд', 'Umzug', 'Moving', '📦', 5, true),
  ('repair', 'Ремонт', 'Ремонт', 'Reparatur', 'Repair', '🔧', 6, true),
  ('translation', 'Переклад', 'Перевод', 'Übersetzung', 'Translation', '📝', 7, true),
  ('beauty', 'Краса', 'Красота', 'Schönheit', 'Beauty', '💇', 8, true),
  ('it', 'IT послуги', 'IT услуги', 'IT-Dienstleistungen', 'IT Services', '💻', 9, true),
  ('tutoring', 'Репетиторство', 'Репетиторство', 'Nachhilfe', 'Tutoring', '📚', 10, true),
  ('childcare', 'Няні та догляд', 'Уход за детьми', 'Kinderbetreuung', 'Childcare', '👶', 11, true),
  ('legal', 'Юридичні послуги', 'Юридические услуги', 'Rechtsberatung', 'Legal Services', '⚖️', 12, true),
  ('auto', 'Авто', 'Авто', 'Auto', 'Auto Services', '🚗', 13, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk,
  name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de,
  name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon,
  sort_order = EXCLUDED.sort_order,
  is_active = EXCLUDED.is_active;

-- Create test users (you need to create these users via auth first, then run this)
-- These are example UUIDs - replace with actual user IDs from your Supabase Auth

-- For demo purposes, let's create providers with the admin service role
-- In production, providers are created through the app registration flow

-- If you have users already created via auth, you can insert providers like this:
-- First, get user IDs from your Supabase Auth dashboard

-- Example: Insert a demo provider (replace UUID with real user ID)
-- INSERT INTO providers (user_id, category_id, title, description, city, price_from, price_to, is_verified, is_active, has_gewerbe, rating, reviews_count)
-- SELECT
--   id,
--   (SELECT id FROM categories WHERE slug = 'cleaning' LIMIT 1),
--   'Прибирання квартир та офісів',
--   'Якісне прибирання з використанням професійних засобів. Досвід роботи 5 років.',
--   'Berlin',
--   25,
--   50,
--   true,
--   true,
--   true,
--   4.8,
--   15
-- FROM auth.users
-- WHERE email = 'your-test-email@example.com'
-- LIMIT 1;

-- Quick way to verify data:
-- SELECT * FROM categories;
-- SELECT * FROM providers;
-- SELECT * FROM users;

-- ============================================
-- DEMO PROVIDERS FOR TESTING
-- ============================================
-- This creates demo providers using existing auth users
-- Run this AFTER you have at least one registered user

-- Step 1: First, check if you have any users
-- SELECT id, email FROM auth.users;

-- Step 2: Insert demo providers using your actual user IDs
-- Replace 'YOUR_USER_ID_HERE' with a real UUID from auth.users

-- Or use this auto-insert that creates providers for the first available user:
DO $$
DECLARE
  user_record RECORD;
  cat_id INTEGER;
BEGIN
  -- Get the first user from auth.users
  SELECT id, email INTO user_record FROM auth.users LIMIT 1;

  IF user_record.id IS NULL THEN
    RAISE NOTICE 'No users found in auth.users. Please register a user first.';
    RETURN;
  END IF;

  -- Ensure user exists in public.users table
  INSERT INTO users (id, email, full_name, phone, city, language)
  VALUES (user_record.id, user_record.email, 'Demo User', '+49123456789', 'Berlin', 'uk')
  ON CONFLICT (id) DO UPDATE SET city = 'Berlin';

  -- Get cleaning category
  SELECT id INTO cat_id FROM categories WHERE slug = 'cleaning' LIMIT 1;

  -- Insert demo provider if not exists
  INSERT INTO providers (user_id, category_id, title, description, city, price_from, price_to, is_verified, is_active, has_gewerbe, rating, reviews_count)
  VALUES (
    user_record.id,
    cat_id,
    'Прибирання квартир та офісів',
    'Якісне прибирання з використанням професійних засобів. Працюю у всіх районах Берліна. Великий досвід роботи з українськими та німецькими клієнтами.',
    'Berlin',
    25,
    60,
    true,
    true,
    true,
    4.9,
    25
  )
  ON CONFLICT (user_id) DO NOTHING;

  RAISE NOTICE 'Demo provider created for user: %', user_record.email;
END $$;

-- ============================================
-- INSERT MULTIPLE DEMO PROVIDERS (Manual)
-- ============================================
-- If you want multiple providers, create multiple users via the app,
-- then run this script after replacing the UUIDs:

/*
-- Provider 1: Cleaning in Berlin
INSERT INTO providers (user_id, category_id, title, description, city, price_from, price_to, is_verified, is_active, has_gewerbe, rating, reviews_count)
SELECT
  'REPLACE_WITH_USER_ID_1'::uuid,
  (SELECT id FROM categories WHERE slug = 'cleaning'),
  'Прибирання квартир',
  'Професійне прибирання квартир та будинків',
  'Berlin',
  20, 45, true, true, true, 4.8, 15;

-- Provider 2: Repair in Munich
INSERT INTO providers (user_id, category_id, title, description, city, price_from, price_to, is_verified, is_active, has_gewerbe, rating, reviews_count)
SELECT
  'REPLACE_WITH_USER_ID_2'::uuid,
  (SELECT id FROM categories WHERE slug = 'repair'),
  'Ремонт квартир',
  'Всі види ремонтних робіт: сантехніка, електрика, меблі',
  'München',
  30, 80, true, true, true, 4.7, 22;

-- Provider 3: Moving in Hamburg
INSERT INTO providers (user_id, category_id, title, description, city, price_from, price_to, is_verified, is_active, has_gewerbe, rating, reviews_count)
SELECT
  'REPLACE_WITH_USER_ID_3'::uuid,
  (SELECT id FROM categories WHERE slug = 'moving'),
  'Переїзди та перевезення',
  'Швидкі переїзди з власним транспортом. Бережне ставлення до речей.',
  'Hamburg',
  50, 150, true, true, true, 4.9, 30;

-- Provider 4: IT in Frankfurt
INSERT INTO providers (user_id, category_id, title, description, city, price_from, price_to, is_verified, is_active, has_gewerbe, rating, reviews_count)
SELECT
  'REPLACE_WITH_USER_ID_4'::uuid,
  (SELECT id FROM categories WHERE slug = 'it'),
  'IT консультації',
  'Налаштування комп''ютерів, мереж, допомога з програмами',
  'Frankfurt',
  40, 100, true, true, false, 4.6, 18;

-- Provider 5: Translation in Cologne
INSERT INTO providers (user_id, category_id, title, description, city, price_from, price_to, is_verified, is_active, has_gewerbe, rating, reviews_count)
SELECT
  'REPLACE_WITH_USER_ID_5'::uuid,
  (SELECT id FROM categories WHERE slug = 'translation'),
  'Переклади документів',
  'Переклад з/на німецьку, англійську, українську. Офіційне завірення.',
  'Köln',
  25, 75, true, true, true, 5.0, 45;
*/
