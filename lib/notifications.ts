import { createAdminClient } from '@/lib/supabase/server'
import { sendEmail } from '@/lib/email'
import { sendWebPush } from '@/lib/web-push'

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://nativo.eu'

// Escape HTML special characters to prevent injection
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

export type NotificationPayload = {
  userId: string
  type: string
  title: string
  message: string
  link?: string | null
  // i18n support
  titleKey?: string
  messageKey?: string
  params?: Record<string, string | number>
}

type UserContact = {
  id: string
  email: string | null
  full_name: string | null
  telegram_id: number | null
  notifications_email: boolean | null
  notifications_telegram: boolean | null
}

export async function createInAppNotification(payload: NotificationPayload) {
  const adminClient = createAdminClient()
  const data: any = {
    user_id: payload.userId,
    type: payload.type,
    title: payload.title,
    message: payload.message,
    link: payload.link || null,
  }

  // Add i18n fields if provided
  if (payload.titleKey) data.title_key = payload.titleKey
  if (payload.messageKey) data.message_key = payload.messageKey
  if (payload.params) data.params = payload.params

  await adminClient.from('notifications').insert(data)
}

export async function sendTelegramNotification(user: UserContact, payload: NotificationPayload) {
  if (!TELEGRAM_BOT_TOKEN || !user.telegram_id || !user.notifications_telegram) return

  let text = `📢 <b>${escapeHtml(payload.title)}</b>\n\n${escapeHtml(payload.message)}`
  let keyboard: any = undefined

  if (payload.type === 'response_accepted') {
    text = `✅ <b>${escapeHtml(payload.title)}</b>\n\n${escapeHtml(payload.message)}`
  } else if (payload.type === 'new_response') {
    text = `💬 <b>${escapeHtml(payload.title)}</b>\n\n${escapeHtml(payload.message)}`
  } else if (payload.type === 'new_message') {
    text = `📩 <b>${escapeHtml(payload.title)}</b>\n\n${escapeHtml(payload.message)}`
  }

  if (payload.link) {
    const actionText = payload.type === 'response_accepted' ? '💬 Відкрити чат' : '👀 Переглянути'
    keyboard = { inline_keyboard: [[{ text: actionText, url: `${APP_URL}${payload.link}` }]] }
  }

  await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: user.telegram_id,
      text,
      parse_mode: 'HTML',
      reply_markup: keyboard,
    }),
  })
}

export async function sendEmailNotification(user: UserContact, payload: NotificationPayload) {
  if (!user.email || !user.notifications_email) return

  const linkHtml = payload.link
    ? `<table width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 0;"><tr><td align="center"><a href="${APP_URL}${payload.link}" style="display:inline-block;padding:12px 32px;background:linear-gradient(135deg,#6c8aff,#5b7eff);color:#fff;text-decoration:none;border-radius:12px;font-size:14px;font-weight:600;">Відкрити</a></td></tr></table>`
    : ''

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;padding:40px 20px;">
<tr><td align="center">
<table width="480" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:16px;border:1px solid #e5e7eb;overflow:hidden;">
  <tr>
    <td style="background:linear-gradient(135deg,#6c8aff,#5b7eff);padding:28px 32px;text-align:center;">
      <table cellpadding="0" cellspacing="0" style="margin:0 auto;">
        <tr>
          <td style="width:36px;height:36px;background:rgba(255,255,255,0.2);border-radius:10px;text-align:center;vertical-align:middle;font-size:18px;font-weight:bold;color:#fff;line-height:36px;">N</td>
          <td style="padding-left:10px;color:#fff;font-size:20px;font-weight:600;letter-spacing:-0.3px;">Nativo</td>
        </tr>
      </table>
    </td>
  </tr>
  <tr>
    <td style="padding:32px;">
      <h2 style="margin:0 0 12px;color:#111827;font-size:17px;font-weight:600;">${escapeHtml(payload.title)}</h2>
      <p style="margin:0 0 20px;color:#6b7280;font-size:14px;line-height:1.6;">${escapeHtml(payload.message)}</p>
      ${linkHtml}
    </td>
  </tr>
  <tr>
    <td style="padding:16px 32px;background:#f9fafb;text-align:center;border-top:1px solid #f3f4f6;">
      <p style="margin:0;color:#9ca3af;font-size:11px;">© 2026 Nativo — nativo.eu</p>
    </td>
  </tr>
</table>
</td></tr>
</table>
</body>
</html>`

  await sendEmail({
    to: user.email,
    subject: payload.title,
    html,
  })
}

export async function notifyUser(payload: NotificationPayload) {
  const adminClient = createAdminClient()
  const { data: user } = await adminClient
    .from('users')
    .select('id, email, full_name, telegram_id, notifications_email, notifications_telegram, notifications_push')
    .eq('id', payload.userId)
    .single()

  if (!user) return

  const userContact = user as UserContact & { notifications_push?: boolean }

  // Don't create in-app notifications for messages (they're shown on /messages page)
  // But still send email/telegram notifications when user is offline
  if (payload.type !== 'new_message') {
    await createInAppNotification(payload)
  }

  const promises: Promise<any>[] = [
    sendTelegramNotification(userContact, payload),
    sendEmailNotification(userContact, payload),
  ];

  // Only send web push if user has opted in
  if (userContact.notifications_push !== false) {
    promises.push(sendWebPush(payload.userId, {
      title: payload.title,
      body: payload.message,
      url: payload.link || '/',
      tag: payload.type,
    }));
  }

  await Promise.allSettled(promises)
}
