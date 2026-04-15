#!/usr/bin/env node

/**
 * NashMaster Database CLI
 *
 * Использование:
 *   npm run db:migrate   - Применить миграции (создать таблицы)
 *   npm run db:seed      - Заполнить тестовыми данными
 *   npm run db:reset     - Очистить и пересоздать БД
 *   npm run db:status    - Проверить состояние БД
 */

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import chalk from 'chalk';
import ora from 'ora';

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error(chalk.red('Ошибка: Настройте переменные Supabase в .env.local'));
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

const command = process.argv[2];

// ==================== SQL MIGRATIONS ====================

const migrations = `
-- Включаем расширения
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Таблица пользователей
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  phone TEXT,
  avatar_url TEXT,
  city TEXT,
  country TEXT DEFAULT 'DE',
  language TEXT DEFAULT 'uk',
  is_provider BOOLEAN DEFAULT false,
  telegram_id BIGINT,
  telegram_username TEXT,
  notifications_email BOOLEAN DEFAULT true,
  notifications_push BOOLEAN DEFAULT true,
  notifications_telegram BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Таблица категорий
CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name_uk TEXT NOT NULL,
  name_ru TEXT NOT NULL,
  name_de TEXT NOT NULL,
  name_en TEXT,
  icon TEXT,
  parent_id INTEGER REFERENCES categories(id),
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Таблица профилей майстров
CREATE TABLE IF NOT EXISTS providers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  category_id INTEGER REFERENCES categories(id),
  title TEXT NOT NULL,
  description TEXT,
  city TEXT NOT NULL,
  service_areas TEXT[],
  price_from DECIMAL,
  price_to DECIMAL,
  price_unit TEXT DEFAULT 'hour',
  portfolio_urls TEXT[],
  is_verified BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  has_gewerbe BOOLEAN DEFAULT false,
  has_transport BOOLEAN DEFAULT false,
  can_invoice BOOLEAN DEFAULT false,
  rating DECIMAL DEFAULT 0,
  reviews_count INTEGER DEFAULT 0,
  views_count INTEGER DEFAULT 0,
  response_time_hours INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Таблица заявок
CREATE TABLE IF NOT EXISTS requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  category_id INTEGER REFERENCES categories(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT,
  budget_from DECIMAL,
  budget_to DECIMAL,
  deadline DATE,
  images TEXT[],
  status TEXT DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'completed', 'cancelled')),
  responses_count INTEGER DEFAULT 0,
  views_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Таблица откликов на заявки
CREATE TABLE IF NOT EXISTS responses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  request_id UUID REFERENCES requests(id) ON DELETE CASCADE,
  provider_id UUID REFERENCES providers(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  price DECIMAL,
  estimated_time TEXT,
  is_accepted BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(request_id, provider_id)
);

-- Таблица чатов
CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  participant_1 UUID REFERENCES users(id) ON DELETE CASCADE,
  participant_2 UUID REFERENCES users(id) ON DELETE CASCADE,
  request_id UUID REFERENCES requests(id) ON DELETE SET NULL,
  last_message TEXT,
  last_message_at TIMESTAMPTZ,
  unread_count_1 INTEGER DEFAULT 0,
  unread_count_2 INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Таблица сообщений
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  image_url TEXT,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Таблица отзывов
CREATE TABLE IF NOT EXISTS reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider_id UUID REFERENCES providers(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  request_id UUID REFERENCES requests(id) ON DELETE SET NULL,
  rating INTEGER CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  service_type TEXT,
  tags TEXT[],
  images TEXT[],
  is_verified BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(provider_id, user_id, request_id)
);

-- Таблица избранного
CREATE TABLE IF NOT EXISTS favorites (
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  provider_id UUID REFERENCES providers(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, provider_id)
);

-- Таблица уведомлений
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link TEXT,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Индексы для производительности
CREATE INDEX IF NOT EXISTS idx_providers_category ON providers(category_id);
CREATE INDEX IF NOT EXISTS idx_providers_city ON providers(city);
CREATE INDEX IF NOT EXISTS idx_providers_rating ON providers(rating DESC);
CREATE INDEX IF NOT EXISTS idx_requests_status ON requests(status);
CREATE INDEX IF NOT EXISTS idx_requests_city ON requests(city);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_reviews_provider ON reviews(provider_id);

-- Функция обновления updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Триггеры для updated_at
DROP TRIGGER IF EXISTS update_users_updated_at ON users;
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_providers_updated_at ON providers;
CREATE TRIGGER update_providers_updated_at BEFORE UPDATE ON providers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_requests_updated_at ON requests;
CREATE TRIGGER update_requests_updated_at BEFORE UPDATE ON requests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Функция пересчета рейтинга майстра
CREATE OR REPLACE FUNCTION recalculate_provider_rating()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE providers
    SET
        rating = (SELECT COALESCE(AVG(rating), 0) FROM reviews WHERE provider_id = COALESCE(NEW.provider_id, OLD.provider_id)),
        reviews_count = (SELECT COUNT(*) FROM reviews WHERE provider_id = COALESCE(NEW.provider_id, OLD.provider_id))
    WHERE id = COALESCE(NEW.provider_id, OLD.provider_id);
    RETURN COALESCE(NEW, OLD);
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_provider_rating ON reviews;
CREATE TRIGGER update_provider_rating AFTER INSERT OR UPDATE OR DELETE ON reviews
    FOR EACH ROW EXECUTE FUNCTION recalculate_provider_rating();

-- Функция для инкремента счетчика откликов на заявку
CREATE OR REPLACE FUNCTION increment_responses_count(req_id UUID)
RETURNS VOID AS $$
BEGIN
    UPDATE requests
    SET responses_count = responses_count + 1
    WHERE id = req_id;
END;
$$ language 'plpgsql' SECURITY DEFINER;

-- Функция для декремента счетчика откликов на заявку
CREATE OR REPLACE FUNCTION decrement_responses_count(req_id UUID)
RETURNS VOID AS $$
BEGIN
    UPDATE requests
    SET responses_count = GREATEST(responses_count - 1, 0)
    WHERE id = req_id;
END;
$$ language 'plpgsql' SECURITY DEFINER;

-- RLS (Row Level Security)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

-- Политики для users
DROP POLICY IF EXISTS "Users can read own profile" ON users;
CREATE POLICY "Users can read own profile" ON users FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON users;
CREATE POLICY "Users can update own profile" ON users FOR UPDATE USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON users;
CREATE POLICY "Users can insert own profile" ON users FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Public can read basic user info" ON users;
CREATE POLICY "Public can read basic user info" ON users FOR SELECT USING (true);

-- Политики для providers (публичные профили)
DROP POLICY IF EXISTS "Anyone can read active providers" ON providers;
CREATE POLICY "Anyone can read active providers" ON providers FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS "Providers can update own profile" ON providers;
CREATE POLICY "Providers can update own profile" ON providers FOR UPDATE USING (auth.uid() = user_id);

-- Политики для requests
DROP POLICY IF EXISTS "Anyone can read open requests" ON requests;
CREATE POLICY "Anyone can read open requests" ON requests FOR SELECT USING (status = 'open' OR auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create requests" ON requests;
CREATE POLICY "Users can create requests" ON requests FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Политики для messages
DROP POLICY IF EXISTS "Users can read own messages" ON messages;
CREATE POLICY "Users can read own messages" ON messages FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM conversations
        WHERE id = conversation_id
        AND (participant_1 = auth.uid() OR participant_2 = auth.uid())
    )
);

DROP POLICY IF EXISTS "Users can send messages" ON messages;
CREATE POLICY "Users can send messages" ON messages FOR INSERT WITH CHECK (auth.uid() = sender_id);
`;

// ==================== SEED DATA ====================

const seedData = async () => {
  // Категории
  const categories = [
    { slug: 'repair', name_uk: 'Ремонт та будівництво', name_ru: 'Ремонт и строительство', name_de: 'Reparatur & Bau', icon: '🔧', sort_order: 1 },
    { slug: 'plumber', name_uk: 'Сантехнік', name_ru: 'Сантехник', name_de: 'Klempner', icon: '🚿', parent_id: 1, sort_order: 2 },
    { slug: 'electrician', name_uk: 'Електрик', name_ru: 'Электрик', name_de: 'Elektriker', icon: '⚡', parent_id: 1, sort_order: 3 },
    { slug: 'painter', name_uk: 'Маляр', name_ru: 'Маляр', name_de: 'Maler', icon: '🎨', parent_id: 1, sort_order: 4 },
    { slug: 'moving', name_uk: 'Переїзд', name_ru: 'Переезд', name_de: 'Umzug', icon: '🚚', sort_order: 5 },
    { slug: 'cleaning', name_uk: 'Клінінг', name_ru: 'Клининг', name_de: 'Reinigung', icon: '🧹', sort_order: 6 },
    { slug: 'beauty', name_uk: 'Краса', name_ru: 'Красота', name_de: 'Schönheit', icon: '💇', sort_order: 7 },
    { slug: 'translation', name_uk: 'Переклад', name_ru: 'Перевод', name_de: 'Übersetzung', icon: '📄', sort_order: 8 },
    { slug: 'it', name_uk: 'IT послуги', name_ru: 'IT услуги', name_de: 'IT-Dienste', icon: '💻', sort_order: 9 },
    { slug: 'childcare', name_uk: 'Няні та догляд', name_ru: 'Няни и уход', name_de: 'Kinderbetreuung', icon: '👶', sort_order: 10 },
    { slug: 'legal', name_uk: 'Юридичні послуги', name_ru: 'Юридические услуги', name_de: 'Rechtsberatung', icon: '⚖️', sort_order: 11 },
    { slug: 'auto', name_uk: 'Авто', name_ru: 'Авто', name_de: 'Auto', icon: '🚗', sort_order: 12 },
    { slug: 'tutoring', name_uk: 'Репетитори', name_ru: 'Репетиторы', name_de: 'Nachhilfe', icon: '📚', sort_order: 13 },
  ];

  // Тестовые пользователи
  const testUsers = [
    {
      email: 'oleg@example.com',
      full_name: 'Олег Петренко',
      city: 'Berlin',
      is_provider: true,
      language: 'uk'
    },
    {
      email: 'maria@example.com',
      full_name: 'Марія Коваленко',
      city: 'Munich',
      is_provider: true,
      language: 'uk'
    },
    {
      email: 'ivan@example.com',
      full_name: 'Іван Шевченко',
      city: 'Berlin',
      is_provider: false,
      language: 'uk'
    },
    {
      email: 'andrii@example.com',
      full_name: 'Андрій Бондаренко',
      city: 'Berlin',
      is_provider: true,
      language: 'uk'
    },
    {
      email: 'oksana@example.com',
      full_name: 'Оксана Мельник',
      city: 'Hamburg',
      is_provider: true,
      language: 'uk'
    },
    {
      email: 'viktor@example.com',
      full_name: 'Віктор Ткаченко',
      city: 'Frankfurt',
      is_provider: true,
      language: 'uk'
    },
    {
      email: 'natalia@example.com',
      full_name: 'Наталія Кравченко',
      city: 'Berlin',
      is_provider: true,
      language: 'uk'
    },
    {
      email: 'sergii@example.com',
      full_name: 'Сергій Лисенко',
      city: 'Munich',
      is_provider: true,
      language: 'uk'
    },
    {
      email: 'iryna@example.com',
      full_name: 'Ірина Мельник',
      city: 'Berlin',
      is_provider: true,
      language: 'uk'
    },
    {
      email: 'taras@example.com',
      full_name: 'Тарас Гордієнко',
      city: 'Frankfurt',
      is_provider: true,
      language: 'uk'
    }
  ];

  // Вставляем категории
  console.log('  Добавление категорий...');
  const { error: catError } = await supabase.from('categories').upsert(categories, { onConflict: 'slug' });
  if (catError) console.error('  Ошибка категорий:', catError.message);

  // Создаем тестовых пользователей
  console.log('  Добавление тестовых пользователей...');
  for (const user of testUsers) {
    try {
      // Создаем auth user
      const { data: authData, error: authError } = await supabase.auth.admin.createUser({
        email: user.email,
        email_confirm: true,
        user_metadata: { full_name: user.full_name }
      });

      if (authError && !authError.message.includes('already been registered')) {
        console.error(`  Ошибка создания auth: ${authError.message}`);
        continue;
      }

      const userId = authData?.user?.id;
      if (!userId) continue;

      // Создаем профиль
      await supabase.from('users').upsert({
        id: userId,
        ...user
      }, { onConflict: 'id' });

      // Если майстер - создаем профиль провайдера
      if (user.is_provider) {
        const providerProfiles = {
          'oleg@example.com': {
            category_id: 2, // plumber
            title: 'Сантехнік з досвідом 12 років',
            description: 'Виконую всі види сантехнічних робіт: встановлення та ремонт кранів, змішувачів, унітазів, раковин. Працюю акуратно, прибираю після себе.',
            price_from: 40,
            price_to: 80,
            has_transport: true,
            rating: 4.8,
            reviews_count: 24
          },
          'maria@example.com': {
            category_id: 6, // cleaning
            title: 'Професійний клінінг квартир та офісів',
            description: 'Генеральне та підтримуюче прибирання. Використовую екологічні засоби. Працюю з 2018 року.',
            price_from: 25,
            price_to: 40,
            has_transport: false,
            rating: 4.9,
            reviews_count: 67
          },
          'andrii@example.com': {
            category_id: 3, // electrician
            title: 'Електрик — швидко та надійно',
            description: 'Монтаж електропроводки, встановлення розеток, вимикачів, освітлення. Маю допуск до роботи з електрикою в Німеччині.',
            price_from: 45,
            price_to: 90,
            has_transport: true,
            rating: 4.7,
            reviews_count: 31
          },
          'oksana@example.com': {
            category_id: 7, // beauty
            title: 'Майстер манікюру та педикюру',
            description: 'Класичний та апаратний манікюр, покриття гель-лаком, дизайн нігтів. Працюю на дому у клієнта або в салоні.',
            price_from: 30,
            price_to: 60,
            has_transport: false,
            rating: 5.0,
            reviews_count: 89
          },
          'viktor@example.com': {
            category_id: 5, // moving
            title: 'Переїзди по всій Німеччині',
            description: 'Організую переїзди будь-якої складності. Власний транспорт, вантажники. Досвід роботи 8 років.',
            price_from: 35,
            price_to: 50,
            has_transport: true,
            rating: 4.6,
            reviews_count: 42
          },
          'natalia@example.com': {
            category_id: 8, // translation
            title: 'Переклади DE/UK/EN + супровід',
            description: 'Письмові та усні переклади, супровід до лікаря, Ausländerbehörde, Jobcenter. Сертифікований перекладач.',
            price_from: 40,
            price_to: 100,
            has_transport: false,
            rating: 4.9,
            reviews_count: 156
          },
          'sergii@example.com': {
            category_id: 9, // IT
            title: 'Ремонт компʼютерів та телефонів',
            description: 'Встановлення Windows/MacOS, видалення вірусів, заміна екранів, батарей. Виїзд до клієнта.',
            price_from: 30,
            price_to: 80,
            has_transport: true,
            rating: 4.8,
            reviews_count: 28
          },
          'iryna@example.com': {
            category_id: 7, // beauty
            title: 'Бровист та ламінування вій',
            description: 'Корекція та фарбування брів, ламінування вій. Делікатний підхід, стерильні інструменти.',
            price_from: 25,
            price_to: 60,
            has_transport: false,
            rating: 4.9,
            reviews_count: 41
          },
          'taras@example.com': {
            category_id: 11, // legal
            title: 'Юридичні консультації для українців',
            description: 'Консультації з трудового, міграційного права, оформлення документів, супровід у державних установах.',
            price_from: 50,
            price_to: 120,
            has_transport: false,
            rating: 4.7,
            reviews_count: 19
          }
        };

        const profile = providerProfiles[user.email] || {
          category_id: 6,
          title: 'Послуги',
          description: 'Опис послуг',
          price_from: 30,
          rating: 4.5,
          reviews_count: 10
        };

        await supabase.from('providers').insert({
          user_id: userId,
          category_id: profile.category_id,
          title: profile.title,
          description: profile.description,
          city: user.city,
          service_areas: [user.city],
          price_from: profile.price_from,
          price_to: profile.price_to,
          price_unit: 'hour',
          has_gewerbe: true,
          can_invoice: true,
          has_transport: profile.has_transport || false,
          is_verified: true,
          is_active: true,
          rating: profile.rating || 4.5,
          reviews_count: profile.reviews_count || 0
        });
      }

      console.log(`  ✓ ${user.full_name} (${user.email})`);
    } catch (err) {
      console.error(`  Ошибка: ${err.message}`);
    }
  }

  // Тестовые заявки
  console.log('  Добавление тестовых заявок...');
  const { data: usersData } = await supabase.from('users').select('id').eq('is_provider', false).limit(1);

  if (usersData && usersData[0]) {
    await supabase.from('requests').insert([
      {
        user_id: usersData[0].id,
        category_id: 2,
        title: 'Потрібен сантехнік — тече кран',
        description: 'Кран на кухні тече вже тиждень. Потрібно замінити або відремонтувати. Бажано в цьому тижні.',
        city: 'Berlin',
        budget_from: 50,
        budget_to: 100,
        status: 'open'
      },
      {
        user_id: usersData[0].id,
        category_id: 5,
        title: 'Допомога з переїздом на вихідних',
        description: 'Переїзд з однокімнатної квартири в іншу частину міста. Потрібен транспорт і 2 людини. Є ліжко, диван, холодильник, коробки.',
        city: 'Berlin',
        budget_from: 150,
        budget_to: 200,
        status: 'open'
      },
      {
        user_id: usersData[0].id,
        category_id: 3,
        title: 'Встановити люстру і розетки',
        description: 'Потрібно встановити нову люстру в залі та додати 2 розетки на кухні. Квартира в новобудові.',
        city: 'Berlin',
        budget_from: 80,
        budget_to: 150,
        status: 'open'
      },
      {
        user_id: usersData[0].id,
        category_id: 6,
        title: 'Генеральне прибирання 3-кімнатної квартири',
        description: 'Потрібне генеральне прибирання перед заїздом. Квартира 75 м², порожня. Мити вікна не треба.',
        city: 'Berlin',
        budget_from: 100,
        budget_to: 150,
        status: 'open'
      },
      {
        user_id: usersData[0].id,
        category_id: 8,
        title: 'Супровід до Ausländerbehörde',
        description: 'Потрібен перекладач для візиту в Ausländerbehörde. Продовження дозволу на перебування. Дата: наступний четвер.',
        city: 'Berlin',
        budget_from: 50,
        budget_to: 80,
        status: 'open'
      }
    ]);
    console.log('  ✓ Заявки добавлены');
  }
};

// ==================== COMMANDS ====================

async function runMigrate() {
  const spinner = ora('Применение миграций...').start();

  try {
    // Supabase не поддерживает raw SQL через JS SDK для DDL
    // Нужно выполнить миграции через Supabase Dashboard или CLI

    console.log(chalk.yellow('\n⚠️  Для применения миграций:'));
    console.log('1. Откройте Supabase Dashboard → SQL Editor');
    console.log('2. Скопируйте SQL из файла cli/migrations.sql');
    console.log('3. Выполните запрос\n');
    console.log('Или используйте Supabase CLI:');
    console.log(chalk.cyan('  npx supabase db push'));

    // Сохраняем миграции в файл
    const fs = await import('fs');
    fs.writeFileSync('cli/migrations.sql', migrations);
    console.log(chalk.green('\n✓ Миграции сохранены в cli/migrations.sql'));

    spinner.succeed('Готово');
  } catch (err) {
    spinner.fail('Ошибка');
    console.error(chalk.red(err.message));
  }
}

async function runSeed() {
  const spinner = ora('Заполнение тестовыми данными...').start();

  try {
    spinner.text = 'Добавление данных...';
    await seedData();
    spinner.succeed('База заполнена тестовыми данными');
  } catch (err) {
    spinner.fail('Ошибка');
    console.error(chalk.red(err.message));
  }
}

async function runReset() {
  const readline = await import('readline');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  rl.question(chalk.red('⚠️  Это удалит ВСЕ данные! Продолжить? (yes/no): '), async (answer) => {
    rl.close();

    if (answer !== 'yes') {
      console.log('Отменено');
      return;
    }

    const spinner = ora('Очистка базы...').start();

    try {
      // Удаляем все данные
      await supabase.from('messages').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('conversations').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('reviews').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('responses').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('requests').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('favorites').delete().neq('user_id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('providers').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('notifications').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('users').delete().neq('id', '00000000-0000-0000-0000-000000000000');

      spinner.succeed('База очищена');

      console.log('\nТеперь выполните:');
      console.log(chalk.cyan('  npm run db:seed'));
    } catch (err) {
      spinner.fail('Ошибка');
      console.error(chalk.red(err.message));
    }
  });
}

async function runStatus() {
  const spinner = ora('Проверка состояния БД...').start();

  try {
    const tables = ['users', 'categories', 'providers', 'requests', 'reviews', 'conversations', 'messages'];
    const counts = {};

    for (const table of tables) {
      const { count, error } = await supabase.from(table).select('*', { count: 'exact', head: true });
      counts[table] = error ? 'ошибка' : count;
    }

    spinner.succeed('Состояние базы данных:\n');

    const Table = (await import('cli-table3')).default;
    const table = new Table({
      head: ['Таблица', 'Записей'],
      colWidths: [20, 15]
    });

    for (const [name, count] of Object.entries(counts)) {
      table.push([name, count]);
    }

    console.log(table.toString());
  } catch (err) {
    spinner.fail('Ошибка подключения');
    console.error(chalk.red(err.message));
  }
}

// Main
switch (command) {
  case 'migrate':
    runMigrate();
    break;
  case 'seed':
    runSeed();
    break;
  case 'reset':
    runReset();
    break;
  case 'status':
    runStatus();
    break;
  default:
    console.log(chalk.cyan('NashMaster Database CLI\n'));
    console.log('Команды:');
    console.log('  migrate   Сохранить SQL миграции в файл');
    console.log('  seed      Заполнить тестовыми данными');
    console.log('  reset     Очистить все данные');
    console.log('  status    Показать статус таблиц');
    console.log('\nПример: npm run db:status');
}
