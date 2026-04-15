import { NextRequest, NextResponse } from 'next/server'

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN!

// POST - Setup webhook for Telegram bot
export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const webhookUrl = searchParams.get('webhook_url')

    if (!webhookUrl) {
      return NextResponse.json(
        { error: 'webhook_url is required' },
        { status: 400 }
      )
    }

    // Set webhook
    const setResponse = await fetch(
      `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: webhookUrl,
          allowed_updates: ['message', 'callback_query'],
        }),
      }
    )

    const result = await setResponse.json()

    if (!result.ok) {
      return NextResponse.json(
        { error: result.description },
        { status: 400 }
      )
    }

    // Set bot commands
    await fetch(
      `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setMyCommands`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          commands: [
            { command: 'start', description: 'Почати роботу з ботом' },
            { command: 'requests', description: 'Останні заявки' },
            { command: 'my', description: 'Мої заявки та пропозиції' },
            { command: 'stats', description: 'Статистика платформи' },
            { command: 'settings', description: 'Налаштування сповіщень' },
            { command: 'help', description: 'Допомога' },
          ],
        }),
      }
    )

    // Set Mini App menu button
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://nativo.eu'
    await fetch(
      `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setChatMenuButton`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          menu_button: {
            type: 'web_app',
            text: 'Nativo',
            web_app: { url: `${appUrl}/telegram-app` },
          },
        }),
      }
    )

    return NextResponse.json({
      success: true,
      webhook_url: webhookUrl,
      message: 'Webhook установлено успішно!',
    })
  } catch (error) {
    console.error('Error setting up Telegram webhook:', error)
    return NextResponse.json(
      { error: 'Failed to setup webhook' },
      { status: 500 }
    )
  }
}

// GET - Get current webhook info
export async function GET() {
  try {
    const response = await fetch(
      `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getWebhookInfo`
    )

    const result = await response.json()

    return NextResponse.json(result)
  } catch (error) {
    console.error('Error getting webhook info:', error)
    return NextResponse.json(
      { error: 'Failed to get webhook info' },
      { status: 500 }
    )
  }
}

// DELETE - Remove webhook
export async function DELETE() {
  try {
    const response = await fetch(
      `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/deleteWebhook`
    )

    const result = await response.json()

    return NextResponse.json(result)
  } catch (error) {
    console.error('Error deleting webhook:', error)
    return NextResponse.json(
      { error: 'Failed to delete webhook' },
      { status: 500 }
    )
  }
}
