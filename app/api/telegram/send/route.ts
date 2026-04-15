import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN!
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://nativo.eu'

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

// POST - Send notification to user via Telegram
export async function POST(request: NextRequest) {
  try {
    // Verify API key for internal use
    const apiKey = request.headers.get('x-api-key')
    if (apiKey !== process.env.INTERNAL_API_KEY) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { user_id, type, title, message, link } = body

    if (!user_id || !type || !message) {
      return NextResponse.json(
        { error: 'user_id, type, and message are required' },
        { status: 400 }
      )
    }

    const supabase = createAdminClient()

    // Get user's telegram_id
    const { data: user } = await supabase
      .from('users')
      .select('telegram_id, notifications_telegram, full_name')
      .eq('id', user_id)
      .single()

    if (!user?.telegram_id || !user.notifications_telegram) {
      return NextResponse.json({
        success: false,
        reason: 'User has no Telegram or notifications disabled',
      })
    }

    // Format message based on type
    let formattedMessage = ''
    let keyboard: any = undefined

    switch (type) {
      case 'new_response':
        formattedMessage = `💬 <b>${title}</b>\n\n${message}`
        if (link) {
          keyboard = {
            inline_keyboard: [[{ text: '👀 Переглянути', url: `${APP_URL}${link}` }]],
          }
        }
        break

      case 'response_accepted':
        formattedMessage = `✅ <b>${title}</b>\n\n${message}`
        if (link) {
          keyboard = {
            inline_keyboard: [[{ text: '💬 Відкрити чат', url: `${APP_URL}${link}` }]],
          }
        }
        break

      case 'new_message':
        formattedMessage = `📩 <b>${title}</b>\n\n${message}`
        if (link) {
          keyboard = {
            inline_keyboard: [[{ text: '💬 Відповісти', url: `${APP_URL}${link}` }]],
          }
        }
        break

      case 'new_review':
        formattedMessage = `⭐ <b>${title}</b>\n\n${message}`
        if (link) {
          keyboard = {
            inline_keyboard: [[{ text: '👀 Переглянути', url: `${APP_URL}${link}` }]],
          }
        }
        break

      case 'request_completed':
        formattedMessage = `🎉 <b>${title}</b>\n\n${message}`
        break

      default:
        formattedMessage = `📢 <b>${title}</b>\n\n${message}`
        if (link) {
          keyboard = {
            inline_keyboard: [[{ text: '👀 Переглянути', url: `${APP_URL}${link}` }]],
          }
        }
    }

    await sendTelegramMessage(user.telegram_id, formattedMessage, {
      reply_markup: keyboard,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error sending Telegram notification:', error)
    return NextResponse.json(
      { error: 'Failed to send notification' },
      { status: 500 }
    )
  }
}
