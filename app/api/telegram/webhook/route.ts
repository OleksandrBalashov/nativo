import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { checkRateLimit } from '@/lib/rate-limit'

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN!
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://nativo.eu'

interface TelegramUpdate {
  update_id: number
  message?: {
    message_id: number
    from: {
      id: number
      first_name: string
      last_name?: string
      username?: string
    }
    chat: {
      id: number
      type: string
    }
    text?: string
  }
  callback_query?: {
    id: string
    from: {
      id: number
      username?: string
    }
    data: string
  }
}

async function sendTelegramMessage(chatId: number, text: string, options: any = {}) {
  const response = await fetch(
    `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        ...options,
      }),
    }
  )
  return response.json()
}

async function handleCommand(command: string, chatId: number, userId: number, username?: string) {
  const supabase = createAdminClient()

  switch (command) {
    case '/start': {
      // Check if user exists with this telegram_id
      const { data: existingUser } = await supabase
        .from('users')
        .select('*')
        .eq('telegram_id', userId)
        .single()

      if (existingUser) {
        await sendTelegramMessage(
          chatId,
          `👋 Вітаю, <b>${existingUser.full_name || 'друже'}</b>!\n\n` +
          `Ваш акаунт вже підключено до Nativo.\n\n` +
          `Команди:\n` +
          `/requests - Нові заявки\n` +
          `/my - Мої заявки/пропозиції\n` +
          `/stats - Статистика\n` +
          `/settings - Налаштування\n` +
          `/help - Допомога`
        )
      } else {
        await sendTelegramMessage(
          chatId,
          `👋 Вітаю в <b>Nativo</b>!\n\n` +
          `Я допоможу тобі знайти послуги від українців у Німеччині.\n\n` +
          `Щоб підключити сповіщення, спочатку зареєструйся на сайті:\n` +
          `${APP_URL}/register\n\n` +
          `Потім у профілі вкажи свій Telegram: @${username || 'твій_username'}\n\n` +
          `Або якщо вже зареєстрований, використай команду:\n` +
          `/link <твій email>`,
          {
            reply_markup: {
              inline_keyboard: [
                [{ text: '📱 Відкрити Nativo', url: APP_URL }],
                [{ text: '📝 Зареєструватися', url: `${APP_URL}/register` }],
              ],
            },
          }
        )
      }
      break
    }

    case '/requests': {
      // Get latest open requests
      const { data: requests } = await supabase
        .from('requests')
        .select('id, title, city, budget_from, budget_to, created_at')
        .eq('status', 'open')
        .order('created_at', { ascending: false })
        .limit(5)

      if (!requests?.length) {
        await sendTelegramMessage(chatId, '📋 Поки немає відкритих заявок')
        return
      }

      let message = '📋 <b>Останні заявки:</b>\n\n'

      requests.forEach((req: any, i: number) => {
        const budget = req.budget_from
          ? `💰 ${req.budget_from}${req.budget_to ? `-${req.budget_to}` : ''} €`
          : ''
        message += `${i + 1}. <b>${req.title}</b>\n`
        message += `   📍 ${req.city} ${budget}\n\n`
      })

      await sendTelegramMessage(chatId, message, {
        reply_markup: {
          inline_keyboard: [
            [{ text: '📋 Всі заявки', url: `${APP_URL}/requests` }],
          ],
        },
      })
      break
    }

    case '/my': {
      const { data: user } = await supabase
        .from('users')
        .select('id, is_provider')
        .eq('telegram_id', userId)
        .single()

      if (!user) {
        await sendTelegramMessage(
          chatId,
          '❌ Ваш акаунт не підключено. Використайте /link <email>'
        )
        return
      }

      // Get user's requests
      const { data: myRequests } = await supabase
        .from('requests')
        .select('id, title, status, responses_count')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5)

      let message = '📋 <b>Мої заявки:</b>\n\n'

      if (!myRequests?.length) {
        message += 'У вас ще немає заявок\n\n'
      } else {
        myRequests.forEach((req: any, i: number) => {
          const statusEmoji = req.status === 'open' ? '🟢' : req.status === 'in_progress' ? '🔵' : '⚪'
          message += `${statusEmoji} ${req.title}\n`
          message += `   💬 ${req.responses_count || 0} відгуків\n\n`
        })
      }

      if (user.is_provider) {
        // Get provider's responses
        const { data: provider } = await supabase
          .from('providers')
          .select('id')
          .eq('user_id', user.id)
          .single()

        if (provider) {
          const { data: myResponses } = await supabase
            .from('responses')
            .select('id, is_accepted, request:requests(title)')
            .eq('provider_id', provider.id)
            .order('created_at', { ascending: false })
            .limit(5)

          message += '<b>Мої пропозиції:</b>\n\n'

          if (!myResponses?.length) {
            message += 'У вас ще немає пропозицій\n'
          } else {
            myResponses.forEach((resp: any, i: number) => {
              const statusEmoji = resp.is_accepted ? '✅' : '⏳'
              message += `${statusEmoji} ${resp.request?.title}\n`
            })
          }
        }
      }

      await sendTelegramMessage(chatId, message, {
        reply_markup: {
          inline_keyboard: [
            [{ text: '📋 Мої заявки', url: `${APP_URL}/my-requests` }],
            [{ text: '➕ Нова заявка', url: `${APP_URL}/requests/new` }],
          ],
        },
      })
      break
    }

    case '/stats': {
      const { count: usersCount } = await supabase
        .from('users')
        .select('*', { count: 'exact', head: true })

      const { count: providersCount } = await supabase
        .from('providers')
        .select('*', { count: 'exact', head: true })
        .eq('is_active', true)

      const { count: requestsCount } = await supabase
        .from('requests')
        .select('*', { count: 'exact', head: true })

      const { count: openRequestsCount } = await supabase
        .from('requests')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'open')

      await sendTelegramMessage(
        chatId,
        `📊 <b>Статистика Nativo:</b>\n\n` +
        `👥 Користувачів: ${usersCount || 0}\n` +
        `👤 Майстрів: ${providersCount || 0}\n` +
        `📋 Всього заявок: ${requestsCount || 0}\n` +
        `🟢 Відкритих заявок: ${openRequestsCount || 0}`
      )
      break
    }

    case '/settings': {
      const { data: user } = await supabase
        .from('users')
        .select('*')
        .eq('telegram_id', userId)
        .single()

      if (!user) {
        await sendTelegramMessage(
          chatId,
          '❌ Ваш акаунт не підключено. Використайте /link <email>'
        )
        return
      }

      await sendTelegramMessage(
        chatId,
        `⚙️ <b>Налаштування:</b>\n\n` +
        `📧 Email сповіщення: ${user.notifications_email ? '✅' : '❌'}\n` +
        `📱 Telegram сповіщення: ${user.notifications_telegram ? '✅' : '❌'}\n\n` +
        `Змінити налаштування можна в профілі на сайті.`,
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: '⚙️ Відкрити профіль', url: `${APP_URL}/profile` }],
              [
                { text: user.notifications_telegram ? '🔕 Вимкнути' : '🔔 Увімкнути', callback_data: 'toggle_notifications' },
              ],
            ],
          },
        }
      )
      break
    }

    case '/help': {
      await sendTelegramMessage(
        chatId,
        `ℹ️ <b>Допомога Nativo Bot</b>\n\n` +
        `<b>Команди:</b>\n` +
        `/start - Почати\n` +
        `/find <запит> - Знайти майстра (напр. /find сантехник Берлін)\n` +
        `/requests - Останні заявки\n` +
        `/my - Мої заявки та пропозиції\n` +
        `/stats - Статистика платформи\n` +
        `/settings - Налаштування сповіщень\n` +
        `/link <email> - Підключити акаунт\n` +
        `/unlink - Відключити акаунт\n\n` +
        `<b>Що я можу:</b>\n` +
        `• Знаходити майстрів за запитом\n` +
        `• Сповіщати про нові заявки\n` +
        `• Сповіщати про відгуки на ваші заявки\n` +
        `• Сповіщати про нові повідомлення\n\n` +
        `Питання? Пиши на support@nativo.eu`
      )
      break
    }

    default: {
      // Check if it's /find command (shortcut for provider search)
      if (command.startsWith('/find ')) {
        const query = command.replace('/find ', '').trim()
        if (query.length < 2) {
          await sendTelegramMessage(chatId, '🔍 Вкажіть що шукаєте: /find сантехник Берлін')
          return
        }
        await handleAIConcierge(query, chatId, userId, supabase)
        return
      }

      // Check if it's /link command with email
      if (command.startsWith('/link ')) {
        const email = command.replace('/link ', '').trim().toLowerCase()

        if (!email || !email.includes('@')) {
          await sendTelegramMessage(chatId, '❌ Вкажіть правильний email: /link your@email.com')
          return
        }

        // Generate a 6-digit verification code instead of linking immediately
        const verifyCode = Math.floor(100000 + Math.random() * 900000).toString()

        // Store the pending link request with verification code
        const { data: user } = await supabase
          .from('users')
          .select('id')
          .eq('email', email)
          .single()

        if (!user) {
          await sendTelegramMessage(
            chatId,
            `❌ Користувача з email ${email} не знайдено.\n\n` +
            `Спочатку зареєструйтесь на сайті: ${APP_URL}/register`
          )
          return
        }

        // Store pending verification in user's metadata
        await supabase
          .from('users')
          .update({
            telegram_link_code: verifyCode,
            telegram_link_chat_id: String(chatId),
            telegram_link_user_id: String(userId),
            telegram_link_username: username || null,
          })
          .eq('id', user.id)

        await sendTelegramMessage(
          chatId,
          `🔐 Код підтвердження: <b>${verifyCode}</b>\n\n` +
          `Введіть цей код на сайті в налаштуваннях профілю, щоб підключити Telegram.\n` +
          `Або надішліть команду: /verify ${verifyCode}`
        )
        return
      }

      if (command.startsWith('/verify ')) {
        const code = command.replace('/verify ', '').trim()

        if (!code || code.length !== 6) {
          await sendTelegramMessage(chatId, '❌ Вкажіть 6-значний код: /verify 123456')
          return
        }

        // Rate-limit verify attempts to prevent brute force of 6-digit codes
        const verifyRl = checkRateLimit(`telegram_verify:${chatId}`, { maxRequests: 5, windowMs: 60 * 60 * 1000 })
        if (!verifyRl.allowed) {
          await sendTelegramMessage(chatId, '⛔️ Забагато спроб. Спробуйте через годину.')
          return
        }

        // Find user with matching verification code and telegram chat id
        const { data: user, error } = await supabase
          .from('users')
          .update({
            telegram_id: userId,
            telegram_username: username,
            notifications_telegram: true,
            telegram_link_code: null,
            telegram_link_chat_id: null,
            telegram_link_user_id: null,
            telegram_link_username: null,
          })
          .eq('telegram_link_code', code)
          .eq('telegram_link_chat_id', String(chatId))
          .select()
          .single()

        if (error || !user) {
          await sendTelegramMessage(chatId, '❌ Невірний код або термін дії закінчився.')
          return
        }

        await sendTelegramMessage(
          chatId,
          `✅ Акаунт успішно підключено!\n\n` +
          `Тепер ви будете отримувати сповіщення в Telegram.`
        )
        return
      }

      if (command === '/unlink') {
        const { error } = await supabase
          .from('users')
          .update({
            telegram_id: null,
            telegram_username: null,
            notifications_telegram: false,
          })
          .eq('telegram_id', userId)

        if (error) {
          await sendTelegramMessage(chatId, '❌ Помилка при відключенні акаунту')
          return
        }

        await sendTelegramMessage(
          chatId,
          '✅ Акаунт відключено. Ви більше не будете отримувати сповіщення.'
        )
        return
      }

      // Not a command — try AI Concierge (natural language provider search)
      await handleAIConcierge(command, chatId, userId, supabase)
    }
  }
}

// AI Concierge — understands natural language and finds providers
async function handleAIConcierge(text: string, chatId: number, userId: number, supabase: ReturnType<typeof createAdminClient>) {
  const OPENAI_KEY = process.env.OPENAI_API_KEY

  if (!OPENAI_KEY || text.length < 5) {
    await sendTelegramMessage(chatId, '❓ Використайте /help для списку команд.')
    return
  }

  // Send typing indicator
  await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendChatAction`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, action: 'typing' }),
  })

  // Get categories for context
  const { data: categories } = await supabase
    .from('categories')
    .select('id, slug, name_uk, name_ru, name_en, name_de, name_tr, name_pl, name_ar, name_ro, parent_id')
    .eq('is_active', true)

  const catList = (categories || [])
    .filter(c => c.parent_id !== null)
    .map(c => `${c.id}:${c.name_uk}/${c.name_en}`)
    .join(', ')

  try {
    // Use AI to parse the request
    const aiRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_KEY}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: `You parse user service requests for Nativo (marketplace for Ukrainian/Russian providers in Europe). Extract intent as JSON only (no markdown):
{"category_id": <number or null>, "city": "<city or null>", "language": "<uk|ru|de|en or null>", "budget_max": <number or null>, "summary": "<1-line description in Ukrainian>"}
Categories: ${catList}`,
          },
          { role: 'user', content: text },
        ],
        max_tokens: 150,
        temperature: 0.2,
      }),
    })

    if (!aiRes.ok) throw new Error('AI API error')

    const aiData = await aiRes.json()
    const content = aiData.choices?.[0]?.message?.content?.trim()
    if (!content) throw new Error('Empty AI response')

    let parsed
    try {
      parsed = JSON.parse(content.replace(/^```json?\n?/, '').replace(/\n?```$/, ''))
    } catch {
      throw new Error('Parse error')
    }

    // Search providers
    let query = supabase
      .from('providers')
      .select('id, title, city, rating, reviews_count, price_from, languages_spoken, users!providers_user_id_fkey(full_name)')
      .eq('is_active', true)
      .order('rating', { ascending: false })
      .limit(5)

    if (parsed.category_id) {
      query = query.eq('category_id', parsed.category_id)
    }
    if (parsed.city) {
      query = query.ilike('city', `%${parsed.city}%`)
    }

    const { data: providers } = await query

    if (!providers || providers.length === 0) {
      await sendTelegramMessage(
        chatId,
        `🔍 <b>${parsed.summary || 'Ваш запит'}</b>\n\nНа жаль, не знайшли підходящих майстрів. Спробуйте створити заявку на сайті:`,
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: '➕ Створити заявку', url: `${APP_URL}/requests/new` }],
            ],
          },
        }
      )
      return
    }

    // Format results
    let message = `🤖 <b>AI Concierge</b>\n\n`
    message += `🔍 <b>${parsed.summary || 'Результати пошуку'}</b>\n\n`

    providers.forEach((p: any, i: number) => {
      const name = p.users?.full_name || 'Майстер'
      const stars = '⭐'.repeat(Math.min(5, Math.round(p.rating || 0)))
      const langs = (p.languages_spoken || []).slice(0, 3).map((l: string) => {
        const flags: Record<string, string> = { uk: '🇺🇦', ru: '🇷🇺', de: '🇩🇪', en: '🇬🇧' }
        return flags[l] || l
      }).join(' ')

      message += `${i + 1}. <b>${name}</b>\n`
      message += `   ${p.title}\n`
      message += `   ${stars} (${p.reviews_count || 0}) | 📍 ${p.city}`
      if (p.price_from) message += ` | від ${p.price_from}€`
      message += `\n   ${langs}\n\n`
    })

    const buttons = providers.slice(0, 3).map((p: any, i: number) => ([
      { text: `${i + 1}. ${p.users?.full_name || 'Профіль'}`, url: `${APP_URL}/providers/${p.id}` },
    ]))
    buttons.push([{ text: '➕ Створити заявку', url: `${APP_URL}/requests/new` }])
    buttons.push([{ text: '🔍 Шукати на сайті', url: `${APP_URL}/providers` }])

    await sendTelegramMessage(chatId, message, {
      reply_markup: { inline_keyboard: buttons },
    })
  } catch (err) {
    // Fallback: simple keyword search without AI
    const searchTerms = text.toLowerCase().replace(/[^a-zA-Zа-яА-ЯіІїЇєЄґҐёЁ0-9\s]/g, '')

    const { data: providers } = await supabase
      .from('providers')
      .select('id, title, city, rating, users!providers_user_id_fkey(full_name)')
      .eq('is_active', true)
      .or(`title.ilike.%${searchTerms.slice(0, 30)}%,description.ilike.%${searchTerms.slice(0, 30)}%`)
      .order('rating', { ascending: false })
      .limit(3)

    if (providers && providers.length > 0) {
      let msg = `🔍 Знайдено ${providers.length} майстрів:\n\n`
      providers.forEach((p: any, i: number) => {
        msg += `${i + 1}. <b>${p.users?.full_name}</b> — ${p.title} (📍${p.city})\n`
      })

      const btns = providers.map((p: any, i: number) => ([
        { text: `${p.users?.full_name || 'Профіль'}`, url: `${APP_URL}/providers/${p.id}` },
      ]))

      await sendTelegramMessage(chatId, msg, { reply_markup: { inline_keyboard: btns } })
    } else {
      await sendTelegramMessage(
        chatId,
        '🔍 Спробуйте пошукати на сайті або створити заявку:',
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: '🔍 Пошук майстрів', url: `${APP_URL}/providers` }],
              [{ text: '➕ Створити заявку', url: `${APP_URL}/requests/new` }],
            ],
          },
        }
      )
    }
  }
}

async function handleCallbackQuery(callbackId: string, data: string, chatId: number, userId: number) {
  const supabase = createAdminClient()

  if (data === 'toggle_notifications') {
    const { data: user } = await supabase
      .from('users')
      .select('notifications_telegram')
      .eq('telegram_id', userId)
      .single()

    if (user) {
      await supabase
        .from('users')
        .update({ notifications_telegram: !user.notifications_telegram })
        .eq('telegram_id', userId)

      await fetch(
        `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/answerCallbackQuery`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            callback_query_id: callbackId,
            text: user.notifications_telegram
              ? '🔕 Сповіщення вимкнено'
              : '🔔 Сповіщення увімкнено',
          }),
        }
      )
    }
  }
}

export async function POST(request: NextRequest) {
  try {
    const update: TelegramUpdate = await request.json()

    if (update.message?.text) {
      const { text, chat, from } = update.message
      await handleCommand(text, chat.id, from.id, from.username)
    }

    if (update.callback_query) {
      const { id, data, from } = update.callback_query
      await handleCallbackQuery(id, data, from.id, from.id)
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Telegram webhook error:', error)
    return NextResponse.json({ ok: true }) // Always return 200 to Telegram
  }
}

// GET - For webhook verification
export async function GET() {
  return NextResponse.json({ status: 'Telegram webhook is active' })
}
