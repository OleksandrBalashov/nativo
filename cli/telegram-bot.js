#!/usr/bin/env node

/**
 * NashMaster Telegram Bot
 *
 * Запуск:
 *   npm run cli:telegram
 *   node cli/telegram-bot.js
 *
 * Команды бота:
 *   /start     - Привязать аккаунт
 *   /help      - Список команд
 *   /requests  - Новые заявки в моей категории
 *   /stats     - Моя статистика
 *   /on        - Включить уведомления
 *   /off       - Выключить уведомления
 */

import TelegramBot from 'node-telegram-bot-api';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import chalk from 'chalk';

dotenv.config({ path: '.env.local' });

const token = process.env.TELEGRAM_BOT_TOKEN;
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!token) {
  console.error(chalk.red('Ошибка: TELEGRAM_BOT_TOKEN не настроен'));
  console.log('Создайте бота через @BotFather и добавьте токен в .env.local');
  process.exit(1);
}

if (!supabaseUrl || !supabaseKey) {
  console.error(chalk.red('Ошибка: Supabase не настроен'));
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

const bot = new TelegramBot(token, { polling: true });

console.log(chalk.green('🤖 NashMaster Telegram Bot запущен'));
console.log(chalk.gray('Нажмите Ctrl+C для остановки\n'));

// ==================== COMMANDS ====================

// /start - Привязка аккаунта
bot.onText(/\/start(?:\s+(.+))?/, async (msg, match) => {
  const chatId = msg.chat.id;
  const linkCode = match[1]; // Код привязки из deep link

  const welcomeMessage = `
🔧 *Ласкаво просимо до NashMaster!*

Я допоможу вам отримувати сповіщення про:
• Нові повідомлення
• Відгуки на ваші заявки
• Нові заявки у вашій категорії

`;

  if (linkCode) {
    // Привязка через deep link
    const { data: user, error } = await supabase
      .from('users')
      .update({
        telegram_id: chatId,
        telegram_username: msg.from.username,
        notifications_telegram: true
      })
      .eq('id', linkCode)
      .select()
      .single();

    if (user) {
      bot.sendMessage(chatId, welcomeMessage + `✅ Акаунт *${user.full_name || user.email}* успішно прив'язано!\n\nВикористовуйте /help для списку команд.`, { parse_mode: 'Markdown' });
    } else {
      bot.sendMessage(chatId, welcomeMessage + `❌ Не вдалося прив'язати акаунт. Спробуйте ще раз з сайту.`, { parse_mode: 'Markdown' });
    }
  } else {
    // Обычный старт
    const keyboard = {
      inline_keyboard: [
        [{ text: '🔗 Прив\'язати акаунт', url: `${process.env.NEXT_PUBLIC_APP_URL}/profile?telegram=${chatId}` }],
        [{ text: '📋 Нові заявки', callback_data: 'requests' }],
        [{ text: '❓ Допомога', callback_data: 'help' }]
      ]
    };

    bot.sendMessage(chatId, welcomeMessage + `Щоб отримувати персональні сповіщення, прив'яжіть свій акаунт на сайті.`, {
      parse_mode: 'Markdown',
      reply_markup: keyboard
    });
  }
});

// /help - Список команд
bot.onText(/\/help/, (msg) => {
  const chatId = msg.chat.id;

  const helpMessage = `
📚 *Команди бота:*

/start - Почати роботу
/help - Цей список команд
/requests - Нові заявки
/stats - Моя статистика (для майстрів)
/on - Увімкнути сповіщення
/off - Вимкнути сповіщення
/unlink - Відв'язати акаунт

💡 *Підказки:*
• Натисніть на заявку, щоб побачити деталі
• Сповіщення приходять автоматично
• Можете керувати налаштуваннями на сайті
`;

  bot.sendMessage(chatId, helpMessage, { parse_mode: 'Markdown' });
});

// /requests - Новые заявки
bot.onText(/\/requests/, async (msg) => {
  const chatId = msg.chat.id;

  // Находим пользователя по telegram_id
  const { data: user } = await supabase
    .from('users')
    .select('id, is_provider')
    .eq('telegram_id', chatId)
    .single();

  if (!user) {
    bot.sendMessage(chatId, '❌ Спочатку прив\'яжіть акаунт командою /start');
    return;
  }

  // Если майстер - показываем заявки в его категории
  let query = supabase
    .from('requests')
    .select('*, categories(name_uk)')
    .eq('status', 'open')
    .order('created_at', { ascending: false })
    .limit(5);

  if (user.is_provider) {
    const { data: provider } = await supabase
      .from('providers')
      .select('category_id, city')
      .eq('user_id', user.id)
      .single();

    if (provider) {
      query = query.eq('category_id', provider.category_id);
    }
  }

  const { data: requests } = await query;

  if (!requests || requests.length === 0) {
    bot.sendMessage(chatId, '📭 Нових заявок поки немає');
    return;
  }

  let message = '📋 *Нові заявки:*\n\n';

  requests.forEach((r, i) => {
    message += `${i + 1}. *${r.title}*\n`;
    message += `   📍 ${r.city}`;
    if (r.budget_to) {
      message += ` • 💰 ${r.budget_from}-${r.budget_to}€`;
    } else if (r.budget_from) {
      message += ` • 💰 від ${r.budget_from}€`;
    }
    message += `\n   📂 ${r.categories?.name_uk || 'Інше'}\n\n`;
  });

  const keyboard = {
    inline_keyboard: requests.map(r => ([
      { text: `📄 ${r.title.substring(0, 30)}...`, url: `${process.env.NEXT_PUBLIC_APP_URL}/requests/${r.id}` }
    ]))
  };

  bot.sendMessage(chatId, message, { parse_mode: 'Markdown', reply_markup: keyboard });
});

// /stats - Статистика майстра
bot.onText(/\/stats/, async (msg) => {
  const chatId = msg.chat.id;

  const { data: user } = await supabase
    .from('users')
    .select('id')
    .eq('telegram_id', chatId)
    .single();

  if (!user) {
    bot.sendMessage(chatId, '❌ Спочатку прив\'яжіть акаунт командою /start');
    return;
  }

  const { data: provider } = await supabase
    .from('providers')
    .select('*, reviews(rating)')
    .eq('user_id', user.id)
    .single();

  if (!provider) {
    bot.sendMessage(chatId, '📊 Статистика доступна тільки для майстрів');
    return;
  }

  const avgRating = provider.reviews?.length > 0
    ? (provider.reviews.reduce((sum, r) => sum + r.rating, 0) / provider.reviews.length).toFixed(1)
    : '—';

  const message = `
📊 *Ваша статистика:*

⭐ Рейтинг: ${avgRating}
📝 Відгуків: ${provider.reviews_count || 0}
👁 Переглядів: ${provider.views_count || 0}
✅ Статус: ${provider.is_active ? 'Активний' : 'Неактивний'}
${provider.is_verified ? '✓ Верифікований' : ''}
`;

  bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
});

// /on - Включить уведомления
bot.onText(/\/on/, async (msg) => {
  const chatId = msg.chat.id;

  const { error } = await supabase
    .from('users')
    .update({ notifications_telegram: true })
    .eq('telegram_id', chatId);

  if (error) {
    bot.sendMessage(chatId, '❌ Не вдалося. Можливо, акаунт не прив\'язано.');
  } else {
    bot.sendMessage(chatId, '🔔 Сповіщення увімкнено!');
  }
});

// /off - Выключить уведомления
bot.onText(/\/off/, async (msg) => {
  const chatId = msg.chat.id;

  const { error } = await supabase
    .from('users')
    .update({ notifications_telegram: false })
    .eq('telegram_id', chatId);

  if (error) {
    bot.sendMessage(chatId, '❌ Не вдалося.');
  } else {
    bot.sendMessage(chatId, '🔕 Сповіщення вимкнено');
  }
});

// /unlink - Отвязать аккаунт
bot.onText(/\/unlink/, async (msg) => {
  const chatId = msg.chat.id;

  const { error } = await supabase
    .from('users')
    .update({
      telegram_id: null,
      telegram_username: null,
      notifications_telegram: false
    })
    .eq('telegram_id', chatId);

  if (error) {
    bot.sendMessage(chatId, '❌ Не вдалося відв\'язати акаунт');
  } else {
    bot.sendMessage(chatId, '✅ Акаунт відв\'язано. Використовуйте /start для нової прив\'язки.');
  }
});

// Обработка callback кнопок
bot.on('callback_query', async (query) => {
  const chatId = query.message.chat.id;

  switch (query.data) {
    case 'requests':
      bot.answerCallbackQuery(query.id);
      bot.emit('text', { chat: { id: chatId }, text: '/requests', from: query.from });
      break;

    case 'help':
      bot.answerCallbackQuery(query.id);
      bot.emit('text', { chat: { id: chatId }, text: '/help', from: query.from });
      break;

    default:
      bot.answerCallbackQuery(query.id, { text: 'Невідома команда' });
  }
});

// ==================== WEBHOOK ФУНКЦИИ ====================

/**
 * Отправка уведомления пользователю
 * Вызывается из API или других сервисов
 */
export async function sendNotification(userId, message, options = {}) {
  const { data: user } = await supabase
    .from('users')
    .select('telegram_id, notifications_telegram')
    .eq('id', userId)
    .single();

  if (!user?.telegram_id || !user.notifications_telegram) {
    return false;
  }

  try {
    await bot.sendMessage(user.telegram_id, message, {
      parse_mode: 'Markdown',
      ...options
    });
    return true;
  } catch (err) {
    console.error('Telegram send error:', err.message);
    return false;
  }
}

/**
 * Уведомление о новом сообщении
 */
export async function notifyNewMessage(userId, senderName, preview) {
  return sendNotification(userId, `
💬 *Нове повідомлення від ${senderName}*

"${preview.substring(0, 100)}${preview.length > 100 ? '...' : ''}"
`, {
    reply_markup: {
      inline_keyboard: [[
        { text: '📱 Відкрити чат', url: `${process.env.NEXT_PUBLIC_APP_URL}/messages` }
      ]]
    }
  });
}

/**
 * Уведомление о новом отклике на заявку
 */
export async function notifyNewResponse(userId, requestTitle, providerName) {
  return sendNotification(userId, `
📋 *Новий відгук на вашу заявку*

"${requestTitle}"

Майстер: ${providerName}
`, {
    reply_markup: {
      inline_keyboard: [[
        { text: '👀 Переглянути', url: `${process.env.NEXT_PUBLIC_APP_URL}/profile/requests` }
      ]]
    }
  });
}

/**
 * Уведомление о новой заявке в категории (для майстров)
 */
export async function notifyNewRequest(categoryId, city, requestTitle, requestId) {
  // Находим всех майстров в этой категории и городе
  const { data: providers } = await supabase
    .from('providers')
    .select('user_id')
    .eq('category_id', categoryId)
    .eq('is_active', true)
    .contains('service_areas', [city]);

  if (!providers) return;

  const { data: users } = await supabase
    .from('users')
    .select('telegram_id, notifications_telegram')
    .in('id', providers.map(p => p.user_id))
    .eq('notifications_telegram', true)
    .not('telegram_id', 'is', null);

  for (const user of (users || [])) {
    try {
      await bot.sendMessage(user.telegram_id, `
📋 *Нова заявка у вашій категорії!*

"${requestTitle}"
📍 ${city}
`, {
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [[
            { text: '👀 Переглянути', url: `${process.env.NEXT_PUBLIC_APP_URL}/requests/${requestId}` }
          ]]
        }
      });
    } catch (err) {
      console.error('Failed to notify:', err.message);
    }
  }
}

// Обработка ошибок
bot.on('polling_error', (error) => {
  console.error(chalk.red('Polling error:'), error.message);
});

process.on('SIGINT', () => {
  console.log(chalk.yellow('\n\nОстановка бота...'));
  bot.stopPolling();
  process.exit(0);
});
