import nodemailer from 'nodemailer'

const SMTP_HOST = process.env.SMTP_HOST || 'smtp.gmail.com'
const SMTP_PORT = parseInt(process.env.SMTP_PORT || '587', 10)
const SMTP_USER = process.env.SMTP_USER
const SMTP_PASS = process.env.SMTP_PASS
const EMAIL_FROM = process.env.EMAIL_FROM || `Nativo <${SMTP_USER}>`
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://nativo.eu'

let transporter: nodemailer.Transporter | null = null

function getTransporter(): nodemailer.Transporter | null {
  if (!SMTP_USER || !SMTP_PASS) return null

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS,
      },
    })
  }
  return transporter
}

/** Strip HTML tags to produce a plain-text version (helps deliverability). */
function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<\/h[1-6]>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export async function sendEmail(options: {
  to: string
  subject: string
  html: string
}): Promise<{ success: boolean; error?: string }> {
  const transport = getTransporter()
  if (!transport) {
    console.warn('Email not configured: SMTP_USER or SMTP_PASS missing')
    return { success: false, error: 'SMTP not configured' }
  }

  try {
    await transport.sendMail({
      from: EMAIL_FROM,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: htmlToText(options.html),
      headers: {
        'List-Unsubscribe': `<${SITE_URL}/unsubscribe?email=${encodeURIComponent(options.to)}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        'Precedence': 'bulk',
      },
    })
    return { success: true }
  } catch (err: any) {
    console.error('Email send error:', err.message)
    return { success: false, error: err.message }
  }
}

export async function sendNewMessageNotification(options: {
  recipientEmail: string
  senderName: string
  messagePreview: string
  conversationId: string
}): Promise<{ success: boolean; error?: string }> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://nativo.eu'
  const conversationUrl = `${siteUrl}/messages/${options.conversationId}`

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
      <h2 style="margin:0 0 8px;color:#111827;font-size:17px;font-weight:600;">Нове повідомлення</h2>
      <p style="margin:0 0 20px;color:#6b7280;font-size:14px;line-height:1.6;">
        <strong style="color:#111827;">${options.senderName}</strong> надіслав(ла) вам повідомлення на Nativo.
      </p>
      <div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:12px;padding:16px;margin:0 0 24px;">
        <p style="margin:0;color:#9ca3af;font-size:13px;font-style:italic;">Текст повідомлення прихований з міркувань конфіденційності. Відкрийте чат, щоб прочитати.</p>
      </div>
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td align="center">
            <a href="${conversationUrl}" style="display:inline-block;padding:12px 32px;background:linear-gradient(135deg,#6c8aff,#5b7eff);color:#fff;text-decoration:none;border-radius:12px;font-size:14px;font-weight:600;">Відкрити чат</a>
          </td>
        </tr>
      </table>
    </td>
  </tr>
  <tr>
    <td style="padding:16px 32px;background:#f9fafb;text-align:center;border-top:1px solid #f3f4f6;">
      <p style="margin:0 0 4px;color:#9ca3af;font-size:11px;">© 2026 Nativo — nativo.eu</p>
      <p style="margin:0;color:#9ca3af;font-size:10px;">Це автоматичне сповіщення.</p>
    </td>
  </tr>
</table>
</td></tr>
</table>
</body>
</html>`

  return sendEmail({
    to: options.recipientEmail,
    subject: `${options.senderName} — нове повідомлення на Nativo`,
    html,
  })
}
