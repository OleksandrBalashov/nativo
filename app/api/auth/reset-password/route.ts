import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { createClient } from '@supabase/supabase-js'
import { sendEmail } from '@/lib/email'
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://nativo.eu'

// On Vercel, NEXT_PUBLIC_SITE_URL may be set to localhost in .env.local — always use the real domain
const RESET_ORIGIN = (() => {
  if (!APP_URL || /localhost|127\.0\.0\.1/.test(APP_URL)) return 'https://nativo.eu'
  return APP_URL
})()

/**
 * Fallback: use Supabase's own email delivery (no custom SMTP needed).
 * This works even when SMTP env vars are missing on Vercel.
 */
async function sendViaSupabase(email: string): Promise<void> {
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    )
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${RESET_ORIGIN}/reset-password`,
    })
    if (error) {
      console.error('[reset-password] Supabase fallback error:', error.message)
    } else {
      console.log('[reset-password] Sent via Supabase built-in email')
    }
  } catch (err: any) {
    console.error('[reset-password] Supabase fallback exception:', err.message)
  }
}

export async function POST(req: NextRequest) {
  // Rate limit by IP — 3 attempts per hour to prevent email spam attacks
  const rl = rateLimit(req, RATE_LIMITS.passwordReset)
  if (rl) return rl

  let email = ''

  try {
    const body = await req.json()
    email = body?.email

    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 })
    }

    const admin = createAdminClient()

    // Generate recovery link via Supabase Admin API
    const { data, error } = await admin.auth.admin.generateLink({
      type: 'recovery',
      email,
      options: {
        redirectTo: `${RESET_ORIGIN}/reset-password`,
      },
    })

    if (error || !data?.properties?.action_link) {
      console.error('[reset-password] generateLink error:', error?.message)
      // User may not exist in Supabase or another error — use Supabase fallback silently
      await sendViaSupabase(email)
      return NextResponse.json({ success: true })
    }

    const resetLink = data.properties.action_link
    console.log('[reset-password] Link generated, origin:', RESET_ORIGIN)

    const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;padding:40px 20px">
<tr><td align="center">
<table width="480" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:16px;border:1px solid #e5e7eb;overflow:hidden">
  <tr>
    <td style="background:linear-gradient(135deg,#6c8aff,#5b7eff);padding:28px 32px;text-align:center">
      <table cellpadding="0" cellspacing="0" style="margin:0 auto;"><tr>
        <td style="width:36px;height:36px;background:rgba(255,255,255,0.2);border-radius:10px;text-align:center;vertical-align:middle;font-size:18px;font-weight:bold;color:#fff;line-height:36px;">N</td>
        <td style="padding-left:10px;color:#fff;font-size:20px;font-weight:600;letter-spacing:-0.3px;">Nativo</td>
      </tr></table>
    </td>
  </tr>
  <tr>
    <td style="padding:32px">
      <h2 style="margin:0 0 16px;color:#111827;font-size:18px;font-weight:600">Скидання пароля / Passwort zurücksetzen</h2>
      <p style="margin:0 0 24px;color:#6b7280;font-size:14px;line-height:1.6">
        Ви запросили скидання пароля на Nativo. Натисніть кнопку нижче, щоб встановити новий пароль.<br><br>
        Sie haben eine Passwortzurücksetzung bei Nativo angefordert. Klicken Sie auf die Schaltfläche unten, um ein neues Passwort festzulegen.
      </p>
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td align="center">
            <a href="${resetLink}" style="display:inline-block;padding:12px 32px;background:linear-gradient(135deg,#6c8aff,#5b7eff);color:#fff;text-decoration:none;border-radius:12px;font-size:14px;font-weight:600">
              Скинути пароль / Passwort zurücksetzen
            </a>
          </td>
        </tr>
      </table>
      <p style="margin:24px 0 0;color:#9ca3af;font-size:12px;line-height:1.5;text-align:center">
        Якщо ви не запитували скидання пароля, проігноруйте цей лист.<br>
        Falls Sie keine Passwortzurücksetzung angefordert haben, ignorieren Sie diese E-Mail.
      </p>
    </td>
  </tr>
  <tr>
    <td style="padding:16px 32px;background:#f9fafb;text-align:center;border-top:1px solid #f3f4f6">
      <p style="margin:0;color:#9ca3af;font-size:11px">&copy; 2026 Nativo &mdash; nativo.eu</p>
    </td>
  </tr>
</table>
</td></tr>
</table>
</body>
</html>`

    console.log('[reset-password] Sending email to:', email)
    const emailResult = await sendEmail({
      to: email,
      subject: 'Скидання пароля / Passwort zurücksetzen — Nativo',
      html,
    })
    console.log('[reset-password] SMTP result:', emailResult)

    // If custom SMTP failed or not configured, fall back to Supabase's built-in email
    if (!emailResult.success) {
      console.warn('[reset-password] SMTP failed, using Supabase fallback. Reason:', emailResult.error)
      await sendViaSupabase(email)
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error('[reset-password] API error:', err.message, err.stack)
    // Last resort: try Supabase fallback if we have the email
    if (email) await sendViaSupabase(email)
    return NextResponse.json({ success: true }) // Don't reveal errors
  }
}
