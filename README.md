# Nativo - Платформа послуг для українців у Європі

Marketplace, де українці в Європі знаходять перевірених майстрів та спеціалістів серед своїх.

## Швидкий старт

### 1. Встановлення залежностей

```bash
cd ukrhelp
npm install
```

### 2. Налаштування Supabase

1. Створіть проект на [supabase.com](https://supabase.com)
2. Скопіюйте `.env.example` в `.env.local`
3. Заповніть змінні:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

### 3. Застосування міграцій БД

```bash
# Генерує SQL файл міграцій
npm run db:migrate

# Відкрийте Supabase Dashboard → SQL Editor
# Скопіюйте вміст cli/migrations.sql і виконайте
```

### 4. Заповнення тестовими даними

```bash
npm run db:seed
```

### 5. Запуск

```bash
npm run dev
```

Відкрийте [http://localhost:3000](http://localhost:3000)

---

## CLI Команди

Управління платформою через терминал без відкриття браузера.

### База даних

```bash
# Перевірити стан БД
npm run db:status

# Застосувати міграції
npm run db:migrate

# Заповнити тестовими даними
npm run db:seed

# Очистити БД (обережно!)
npm run db:reset
```

### Користувачі

```bash
# Список користувачів
npm run cli -- users list
npm run cli -- users list --limit 50
npm run cli -- users list --providers  # тільки майстри

# Інформація про користувача
npm run cli -- users get <user_id>

# Створити користувача (інтерактивно)
npm run cli -- users create

# Видалити користувача
npm run cli -- users delete <user_id>
```

### Майстри (Providers)

```bash
# Список майстрів
npm run cli -- providers list
npm run cli -- providers list --category 2  # фільтр по категорії

# Верифікувати майстра
npm run cli -- providers verify <provider_id>

# Увімкнути/вимкнути профіль
npm run cli -- providers toggle <provider_id>
```

### Заявки (Requests)

```bash
# Список заявок
npm run cli -- requests list
npm run cli -- requests list --status open
npm run cli -- requests list --status completed

# Закрити заявку
npm run cli -- requests close <request_id>
npm run cli -- requests close <request_id> --status cancelled
```

### Категорії

```bash
# Список категорій
npm run cli -- categories list

# Додати категорію (інтерактивно)
npm run cli -- categories add
```

### Статистика

```bash
# Загальна статистика платформи
npm run cli -- stats
```

### Сповіщення

```bash
# Надіслати email користувачу
npm run cli -- notify email <user_id> "Тема" "Текст повідомлення"

# Масова розсилка
npm run cli -- notify broadcast "Текст повідомлення"
npm run cli -- notify broadcast "Текст" --providers  # тільки майстрам
```

### Бекап

```bash
# Експорт даних в JSON
npm run cli -- backup
npm run cli -- backup --output my-backup.json
```

### Telegram Bot

```bash
# Запустити Telegram бота
npm run cli:telegram
```

---

## Структура проекту

```
ukrhelp/
├── app/                    # Next.js App Router
│   ├── page.tsx           # Головна сторінка
│   ├── login/             # Авторизація
│   ├── register/          # Реєстрація
│   ├── providers/         # Список та профілі майстрів
│   ├── requests/          # Заявки
│   └── api/               # API routes
├── cli/                    # CLI інструменти
│   ├── index.js           # Головний CLI
│   ├── db.js              # Управління БД
│   └── telegram-bot.js    # Telegram бот
├── components/            # React компоненти
│   ├── ui/               # Базові UI компоненти
│   ├── cards/            # Картки (Provider, Request, etc)
│   ├── forms/            # Форми
│   └── layout/           # Layout компоненти
├── lib/                   # Утиліти та бібліотеки
│   ├── supabase/         # Supabase клієнти
│   └── utils.ts          # Хелпери
├── types/                 # TypeScript типи
└── i18n/                  # Переклади
```

---

## Налаштування сервісів

### Telegram Bot

1. Створіть бота через [@BotFather](https://t.me/botfather)
2. Отримайте токен і додайте в `.env.local`:
   ```env
   TELEGRAM_BOT_TOKEN=your-token
   ```
3. Запустіть: `npm run cli:telegram`

### Email (Resend)

1. Зареєструйтесь на [resend.com](https://resend.com)
2. Отримайте API key і додайте:
   ```env
   RESEND_API_KEY=your-api-key
   EMAIL_FROM=noreply@nativo.eu
   ```

---

## API Endpoints

### Providers
- `GET /api/providers` - Список майстрів
- `GET /api/providers/:id` - Профіль майстра
- `POST /api/providers` - Створити профіль (auth required)

### Requests
- `GET /api/requests` - Список заявок
- `GET /api/requests/:id` - Деталі заявки
- `POST /api/requests` - Створити заявку (auth required)

### Messages
- `GET /api/conversations` - Мої чати
- `POST /api/messages` - Надіслати повідомлення

---

## Deployment

### Vercel

```bash
npm install -g vercel
vercel
```

### Environment Variables на Vercel

Додайте всі змінні з `.env.local` в Settings → Environment Variables.

---

## Технології

- **Frontend:** Next.js 14, React, TypeScript, Tailwind CSS
- **Backend:** Supabase (PostgreSQL, Auth, Realtime, Storage)
- **CLI:** Commander.js, Chalk, Inquirer
- **Notifications:** Resend (email), Telegram Bot API

---

## Ліцензія

MIT
