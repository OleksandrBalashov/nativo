# Nativo - Інструкція по налаштуванню

## 1. Supabase налаштування

### 1.1 Виконай SQL міграції
```bash
cat ukrhelp/cli/migrations.sql | pbcopy
```
Вставь в Supabase Dashboard → SQL Editor і виконай.

### 1.2 Виправ RLS політики
```bash
cat ukrhelp/cli/fix_rls.sql | pbcopy
```
Вставь в Supabase Dashboard → SQL Editor і виконай.

### 1.3 Заповни тестові дані
```bash
cd ukrhelp
npm run db:seed
```

## 2. Google OAuth (опціонально)

Щоб увімкнути вхід через Google:

### 2.1 Google Cloud Console
1. Перейди на https://console.cloud.google.com/
2. Створи новий проект або вибери існуючий
3. APIs & Services → Credentials → Create Credentials → OAuth client ID
4. Application type: Web application
5. Authorized redirect URIs:
   - `https://YOUR_SUPABASE_PROJECT.supabase.co/auth/v1/callback`
6. Збережи Client ID та Client Secret

### 2.2 Supabase Dashboard
1. Authentication → Providers → Google
2. Enable Google provider
3. Вставь Client ID та Client Secret
4. Save

## 3. Telegram Bot налаштування

### 3.1 Створи бота
1. Напиши @BotFather в Telegram
2. Надішли /newbot
3. Введи ім'я бота: Nativo
4. Введи username: nativo_bot (або твій унікальний)
5. Скопіюй токен

### 3.2 Додай токен в .env.local
```
TELEGRAM_BOT_TOKEN=твій_токен
```

### 3.3 Встанови webhook (після деплою)
```bash
# Отримати інформацію про webhook
curl https://your-domain.com/api/telegram/setup

# Встановити webhook
curl -X POST "https://your-domain.com/api/telegram/setup?webhook_url=https://your-domain.com/api/telegram/webhook"
```

### 3.4 Для локальної розробки
Використовуй polling mode:
```bash
npm run cli:telegram
```

## 4. Email (Resend)

### 4.1 Отримай API ключ
1. Зареєструйся на https://resend.com
2. API Keys → Create API Key
3. Додай в .env.local:
```
RESEND_API_KEY=re_xxxxxxxxxxxx
```

## 5. Змінні середовища (.env.local)

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJxxx
SUPABASE_SERVICE_ROLE_KEY=eyJxxx

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Telegram (опціонально)
TELEGRAM_BOT_TOKEN=123456:ABC-xxx

# Email (опціонально)
RESEND_API_KEY=re_xxx

# Internal API (для внутрішніх запитів)
INTERNAL_API_KEY=your-random-secret-key
```

## 6. CLI команди

```bash
# База даних
npm run db:migrate    # Показати інструкцію міграції
npm run db:seed       # Заповнити тестовими даними
npm run db:status     # Перевірити статус таблиць
npm run db:reset      # Очистити всі дані (обережно!)

# Управління
npm run cli users     # Список користувачів
npm run cli providers # Список майстрів
npm run cli requests  # Список заявок
npm run cli stats     # Статистика

# Telegram бот (polling mode для розробки)
npm run cli:telegram

# Розробка
npm run dev           # Запуск сервера
npm run build         # Збірка
npm run lint          # Перевірка коду
```

## 7. Деплой на Vercel

```bash
# Встанови Vercel CLI
npm i -g vercel

# Деплой
vercel

# Production деплой
vercel --prod
```

Після деплою:
1. Додай всі змінні середовища в Vercel Dashboard
2. Оновий webhook URL для Telegram бота
3. Оновив Supabase Site URL і Redirect URLs

## 8. Структура проекту

```
ukrhelp/
├── app/                    # Next.js App Router
│   ├── api/               # API routes
│   │   ├── requests/      # API заявок
│   │   ├── responses/     # API відгуків
│   │   ├── reviews/       # API відгуків
│   │   ├── notifications/ # API сповіщень
│   │   └── telegram/      # Telegram webhook
│   ├── (auth)/            # Авторизація
│   ├── categories/        # Категорії
│   ├── messages/          # Чат
│   ├── profile/           # Профіль
│   ├── providers/         # Майстри
│   ├── requests/          # Заявки
│   └── become-provider/   # Стати майстром
├── cli/                   # CLI інструменти
│   ├── index.js          # Головний CLI
│   ├── db.js             # Управління БД
│   ├── telegram-bot.js   # Telegram бот (polling)
│   ├── migrations.sql    # SQL схема
│   ├── fix_rls.sql       # Виправлення RLS
│   └── SETUP.md          # Ця інструкція
├── components/            # React компоненти
├── lib/                   # Утиліти
└── types/                 # TypeScript типи
```
