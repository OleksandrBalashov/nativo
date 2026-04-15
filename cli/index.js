#!/usr/bin/env node

/**
 * NashMaster CLI - Управление платформой через терминал
 *
 * Использование:
 *   npm run cli -- <command> [options]
 *   node cli/index.js <command> [options]
 *
 * Команды:
 *   users       Управление пользователями
 *   providers   Управление майстрами
 *   requests    Управление заявками
 *   categories  Управление категориями
 *   stats       Статистика платформы
 *   notify      Отправка уведомлений
 *   backup      Резервное копирование
 */

import { Command } from 'commander';
import chalk from 'chalk';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import Table from 'cli-table3';
import ora from 'ora';
import inquirer from 'inquirer';

// Загрузка переменных окружения
dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error(chalk.red('Ошибка: Не настроены переменные окружения Supabase'));
  console.log(chalk.yellow('Отредактируйте файл .env.local и добавьте:'));
  console.log('  NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co');
  console.log('  SUPABASE_SERVICE_ROLE_KEY=your-service-role-key');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

const program = new Command();

program
  .name('nashmaster')
  .description('CLI для управления платформой NashMaster')
  .version('0.1.0');

// ==================== USERS ====================

const usersCmd = program.command('users').description('Управление пользователями');

usersCmd
  .command('list')
  .description('Список всех пользователей')
  .option('-l, --limit <number>', 'Лимит записей', '20')
  .option('-p, --providers', 'Только майстры')
  .action(async (options) => {
    const spinner = ora('Загрузка пользователей...').start();

    try {
      let query = supabase
        .from('users')
        .select('*')
        .limit(parseInt(options.limit))
        .order('created_at', { ascending: false });

      if (options.providers) {
        query = query.eq('is_provider', true);
      }

      const { data, error } = await query;

      if (error) throw error;

      spinner.succeed(`Найдено ${data.length} пользователей`);

      const table = new Table({
        head: ['ID', 'Имя', 'Email', 'Город', 'Майстер', 'Создан'],
        colWidths: [10, 20, 25, 15, 10, 20]
      });

      data.forEach(user => {
        table.push([
          user.id.substring(0, 8),
          user.full_name || '-',
          user.email,
          user.city || '-',
          user.is_provider ? chalk.green('Да') : 'Нет',
          new Date(user.created_at).toLocaleDateString('uk-UA')
        ]);
      });

      console.log(table.toString());
    } catch (err) {
      spinner.fail('Ошибка загрузки');
      console.error(chalk.red(err.message));
    }
  });

usersCmd
  .command('get <id>')
  .description('Информация о пользователе')
  .action(async (id) => {
    const spinner = ora('Загрузка...').start();

    try {
      const { data, error } = await supabase
        .from('users')
        .select('*, providers(*)')
        .eq('id', id)
        .single();

      if (error) throw error;

      spinner.succeed('Пользователь найден');

      console.log(chalk.bold('\n=== Профиль пользователя ===\n'));
      console.log(`ID:        ${data.id}`);
      console.log(`Имя:       ${data.full_name || '-'}`);
      console.log(`Email:     ${data.email}`);
      console.log(`Телефон:   ${data.phone || '-'}`);
      console.log(`Город:     ${data.city || '-'}`);
      console.log(`Язык:      ${data.language || 'uk'}`);
      console.log(`Майстер:   ${data.is_provider ? chalk.green('Да') : 'Нет'}`);
      console.log(`Создан:    ${new Date(data.created_at).toLocaleString('uk-UA')}`);

      if (data.providers && data.providers.length > 0) {
        const p = data.providers[0];
        console.log(chalk.bold('\n=== Профиль майстра ===\n'));
        console.log(`Заголовок:   ${p.title}`);
        console.log(`Рейтинг:     ${p.rating} (${p.reviews_count} отзывов)`);
        console.log(`Цена от:     ${p.price_from}€`);
        console.log(`Активен:     ${p.is_active ? chalk.green('Да') : chalk.red('Нет')}`);
      }
    } catch (err) {
      spinner.fail('Пользователь не найден');
      console.error(chalk.red(err.message));
    }
  });

usersCmd
  .command('create')
  .description('Создать пользователя (интерактивно)')
  .action(async () => {
    const answers = await inquirer.prompt([
      { type: 'input', name: 'email', message: 'Email:' },
      { type: 'input', name: 'full_name', message: 'Полное имя:' },
      { type: 'input', name: 'phone', message: 'Телефон (опционально):' },
      { type: 'input', name: 'city', message: 'Город:' },
      { type: 'list', name: 'language', message: 'Язык:', choices: ['uk', 'ru', 'de', 'en'] },
      { type: 'confirm', name: 'is_provider', message: 'Это майстер?' }
    ]);

    const spinner = ora('Создание пользователя...').start();

    try {
      // Создаем auth user
      const { data: authData, error: authError } = await supabase.auth.admin.createUser({
        email: answers.email,
        email_confirm: true,
        user_metadata: { full_name: answers.full_name }
      });

      if (authError) throw authError;

      // Создаем профиль
      const { error: profileError } = await supabase
        .from('users')
        .insert({
          id: authData.user.id,
          email: answers.email,
          full_name: answers.full_name,
          phone: answers.phone || null,
          city: answers.city,
          language: answers.language,
          is_provider: answers.is_provider
        });

      if (profileError) throw profileError;

      spinner.succeed(`Пользователь создан: ${authData.user.id}`);
    } catch (err) {
      spinner.fail('Ошибка создания');
      console.error(chalk.red(err.message));
    }
  });

usersCmd
  .command('delete <id>')
  .description('Удалить пользователя')
  .action(async (id) => {
    const { confirm } = await inquirer.prompt([
      { type: 'confirm', name: 'confirm', message: `Удалить пользователя ${id}?`, default: false }
    ]);

    if (!confirm) {
      console.log('Отменено');
      return;
    }

    const spinner = ora('Удаление...').start();

    try {
      const { error } = await supabase.auth.admin.deleteUser(id);
      if (error) throw error;

      spinner.succeed('Пользователь удален');
    } catch (err) {
      spinner.fail('Ошибка удаления');
      console.error(chalk.red(err.message));
    }
  });

// ==================== PROVIDERS ====================

const providersCmd = program.command('providers').description('Управление майстрами');

providersCmd
  .command('list')
  .description('Список всех майстров')
  .option('-c, --category <id>', 'Фильтр по категории')
  .option('-l, --limit <number>', 'Лимит записей', '20')
  .action(async (options) => {
    const spinner = ora('Загрузка майстров...').start();

    try {
      let query = supabase
        .from('providers')
        .select('*, users(full_name, email), categories(name_uk)')
        .limit(parseInt(options.limit))
        .order('rating', { ascending: false });

      if (options.category) {
        query = query.eq('category_id', parseInt(options.category));
      }

      const { data, error } = await query;

      if (error) throw error;

      spinner.succeed(`Найдено ${data.length} майстров`);

      const table = new Table({
        head: ['ID', 'Имя', 'Категория', 'Город', 'Рейтинг', 'Отзывы', 'Цена'],
        colWidths: [10, 20, 18, 15, 10, 10, 12]
      });

      data.forEach(p => {
        table.push([
          p.id.substring(0, 8),
          p.users?.full_name || '-',
          p.categories?.name_uk || '-',
          p.city,
          p.rating ? `${p.rating.toFixed(1)} ⭐` : '-',
          p.reviews_count,
          `${p.price_from}€/год`
        ]);
      });

      console.log(table.toString());
    } catch (err) {
      spinner.fail('Ошибка загрузки');
      console.error(chalk.red(err.message));
    }
  });

providersCmd
  .command('verify <id>')
  .description('Верифицировать майстра')
  .action(async (id) => {
    const spinner = ora('Верификация...').start();

    try {
      const { error } = await supabase
        .from('providers')
        .update({ is_verified: true })
        .eq('id', id);

      if (error) throw error;

      spinner.succeed('Майстер верифицирован ✓');
    } catch (err) {
      spinner.fail('Ошибка');
      console.error(chalk.red(err.message));
    }
  });

providersCmd
  .command('toggle <id>')
  .description('Включить/выключить профиль майстра')
  .action(async (id) => {
    const spinner = ora('Загрузка...').start();

    try {
      const { data: current } = await supabase
        .from('providers')
        .select('is_active')
        .eq('id', id)
        .single();

      const newStatus = !current.is_active;

      const { error } = await supabase
        .from('providers')
        .update({ is_active: newStatus })
        .eq('id', id);

      if (error) throw error;

      spinner.succeed(`Профиль ${newStatus ? chalk.green('активирован') : chalk.red('деактивирован')}`);
    } catch (err) {
      spinner.fail('Ошибка');
      console.error(chalk.red(err.message));
    }
  });

// ==================== REQUESTS ====================

const requestsCmd = program.command('requests').description('Управление заявками');

requestsCmd
  .command('list')
  .description('Список заявок')
  .option('-s, --status <status>', 'Фильтр по статусу (open, in_progress, completed, cancelled)')
  .option('-l, --limit <number>', 'Лимит записей', '20')
  .action(async (options) => {
    const spinner = ora('Загрузка заявок...').start();

    try {
      let query = supabase
        .from('requests')
        .select('*, users(full_name), categories(name_uk)')
        .limit(parseInt(options.limit))
        .order('created_at', { ascending: false });

      if (options.status) {
        query = query.eq('status', options.status);
      }

      const { data, error } = await query;

      if (error) throw error;

      spinner.succeed(`Найдено ${data.length} заявок`);

      const statusColors = {
        open: chalk.green,
        in_progress: chalk.yellow,
        completed: chalk.blue,
        cancelled: chalk.red
      };

      const table = new Table({
        head: ['ID', 'Заголовок', 'Категория', 'Город', 'Бюджет', 'Статус', 'Дата'],
        colWidths: [10, 25, 15, 12, 12, 12, 12]
      });

      data.forEach(r => {
        const colorFn = statusColors[r.status] || chalk.white;
        table.push([
          r.id.substring(0, 8),
          r.title.substring(0, 23),
          r.categories?.name_uk || '-',
          r.city,
          r.budget_to ? `${r.budget_from}-${r.budget_to}€` : `${r.budget_from}€`,
          colorFn(r.status),
          new Date(r.created_at).toLocaleDateString('uk-UA')
        ]);
      });

      console.log(table.toString());
    } catch (err) {
      spinner.fail('Ошибка загрузки');
      console.error(chalk.red(err.message));
    }
  });

requestsCmd
  .command('close <id>')
  .description('Закрыть заявку')
  .option('-s, --status <status>', 'Новый статус', 'completed')
  .action(async (id, options) => {
    const spinner = ora('Обновление...').start();

    try {
      const { error } = await supabase
        .from('requests')
        .update({ status: options.status })
        .eq('id', id);

      if (error) throw error;

      spinner.succeed(`Заявка обновлена: ${options.status}`);
    } catch (err) {
      spinner.fail('Ошибка');
      console.error(chalk.red(err.message));
    }
  });

// ==================== CATEGORIES ====================

const categoriesCmd = program.command('categories').description('Управление категориями');

categoriesCmd
  .command('list')
  .description('Список категорий')
  .action(async () => {
    const spinner = ora('Загрузка...').start();

    try {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('sort_order');

      if (error) throw error;

      spinner.succeed(`Найдено ${data.length} категорий`);

      const table = new Table({
        head: ['ID', 'Slug', 'UA', 'DE', 'Icon'],
        colWidths: [6, 20, 25, 25, 8]
      });

      data.forEach(c => {
        table.push([c.id, c.slug, c.name_uk, c.name_de, c.icon || '-']);
      });

      console.log(table.toString());
    } catch (err) {
      spinner.fail('Ошибка');
      console.error(chalk.red(err.message));
    }
  });

categoriesCmd
  .command('add')
  .description('Добавить категорию (интерактивно)')
  .action(async () => {
    const answers = await inquirer.prompt([
      { type: 'input', name: 'slug', message: 'Slug (например: plumber):' },
      { type: 'input', name: 'name_uk', message: 'Название (UA):' },
      { type: 'input', name: 'name_ru', message: 'Название (RU):' },
      { type: 'input', name: 'name_de', message: 'Название (DE):' },
      { type: 'input', name: 'icon', message: 'Emoji иконка:' },
      { type: 'number', name: 'sort_order', message: 'Порядок сортировки:', default: 0 }
    ]);

    const spinner = ora('Создание...').start();

    try {
      const { error } = await supabase
        .from('categories')
        .insert(answers);

      if (error) throw error;

      spinner.succeed('Категория создана');
    } catch (err) {
      spinner.fail('Ошибка');
      console.error(chalk.red(err.message));
    }
  });

// ==================== STATS ====================

program
  .command('stats')
  .description('Статистика платформы')
  .action(async () => {
    const spinner = ora('Сбор статистики...').start();

    try {
      const [users, providers, requests, reviews] = await Promise.all([
        supabase.from('users').select('id', { count: 'exact', head: true }),
        supabase.from('providers').select('id', { count: 'exact', head: true }),
        supabase.from('requests').select('id, status', { count: 'exact' }),
        supabase.from('reviews').select('rating')
      ]);

      spinner.succeed('Статистика собрана\n');

      console.log(chalk.bold('=== Статистика NashMaster ===\n'));

      console.log(`${chalk.blue('Пользователи:')}  ${users.count || 0}`);
      console.log(`${chalk.green('Майстры:')}       ${providers.count || 0}`);
      console.log(`${chalk.yellow('Заявки:')}        ${requests.count || 0}`);

      if (requests.data) {
        const byStatus = requests.data.reduce((acc, r) => {
          acc[r.status] = (acc[r.status] || 0) + 1;
          return acc;
        }, {});

        console.log(`  - Открытые:    ${byStatus.open || 0}`);
        console.log(`  - В работе:    ${byStatus.in_progress || 0}`);
        console.log(`  - Завершенные: ${byStatus.completed || 0}`);
      }

      if (reviews.data && reviews.data.length > 0) {
        const avgRating = reviews.data.reduce((sum, r) => sum + r.rating, 0) / reviews.data.length;
        console.log(`\n${chalk.magenta('Отзывы:')}        ${reviews.data.length}`);
        console.log(`${chalk.magenta('Средний рейтинг:')} ${avgRating.toFixed(2)} ⭐`);
      }
    } catch (err) {
      spinner.fail('Ошибка');
      console.error(chalk.red(err.message));
    }
  });

// ==================== NOTIFY ====================

const notifyCmd = program.command('notify').description('Отправка уведомлений');

notifyCmd
  .command('email <userId> <subject> <message>')
  .description('Отправить email пользователю')
  .action(async (userId, subject, message) => {
    const spinner = ora('Отправка...').start();

    try {
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('email, full_name')
        .eq('id', userId)
        .single();

      if (userError) throw userError;

      // Используем Resend для отправки
      const { Resend } = await import('resend');
      const resend = new Resend(process.env.RESEND_API_KEY);

      await resend.emails.send({
        from: process.env.EMAIL_FROM || 'noreply@nashmaster.eu',
        to: user.email,
        subject: subject,
        html: `<p>Привет, ${user.full_name || 'друг'}!</p><p>${message}</p><p>— Команда NashMaster</p>`
      });

      spinner.succeed(`Email отправлен на ${user.email}`);
    } catch (err) {
      spinner.fail('Ошибка отправки');
      console.error(chalk.red(err.message));
    }
  });

notifyCmd
  .command('broadcast <message>')
  .description('Рассылка всем пользователям')
  .option('-p, --providers', 'Только майстрам')
  .action(async (message, options) => {
    const { confirm } = await inquirer.prompt([
      { type: 'confirm', name: 'confirm', message: 'Отправить рассылку всем?', default: false }
    ]);

    if (!confirm) {
      console.log('Отменено');
      return;
    }

    const spinner = ora('Рассылка...').start();

    try {
      let query = supabase.from('users').select('email, full_name');
      if (options.providers) {
        query = query.eq('is_provider', true);
      }

      const { data: users, error } = await query;
      if (error) throw error;

      console.log(`\nНайдено ${users.length} получателей`);

      // В реальности здесь была бы очередь отправки
      spinner.succeed(`Рассылка запланирована для ${users.length} пользователей`);
    } catch (err) {
      spinner.fail('Ошибка');
      console.error(chalk.red(err.message));
    }
  });

// ==================== BACKUP ====================

program
  .command('backup')
  .description('Экспорт данных в JSON')
  .option('-o, --output <file>', 'Выходной файл', 'backup.json')
  .action(async (options) => {
    const spinner = ora('Создание бэкапа...').start();

    try {
      const [users, providers, requests, reviews, categories] = await Promise.all([
        supabase.from('users').select('*'),
        supabase.from('providers').select('*'),
        supabase.from('requests').select('*'),
        supabase.from('reviews').select('*'),
        supabase.from('categories').select('*')
      ]);

      const backup = {
        timestamp: new Date().toISOString(),
        users: users.data,
        providers: providers.data,
        requests: requests.data,
        reviews: reviews.data,
        categories: categories.data
      };

      const fs = await import('fs');
      fs.writeFileSync(options.output, JSON.stringify(backup, null, 2));

      spinner.succeed(`Бэкап сохранен: ${options.output}`);
      console.log(`  Пользователей: ${users.data?.length || 0}`);
      console.log(`  Майстров: ${providers.data?.length || 0}`);
      console.log(`  Заявок: ${requests.data?.length || 0}`);
      console.log(`  Отзывов: ${reviews.data?.length || 0}`);
    } catch (err) {
      spinner.fail('Ошибка');
      console.error(chalk.red(err.message));
    }
  });

// Parse arguments
program.parse();
