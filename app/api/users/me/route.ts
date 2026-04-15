import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'
import { sendEmail } from '@/lib/email'

// GET - Get current user profile
export async function GET() {
  try {
    const supabase = await createServerClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: profile, error } = await supabase
      .from('users')
      .select('id, full_name, avatar_url, phone, city, country, language, is_provider, is_admin, notifications_email, notifications_push, notifications_telegram, telegram_username, telegram_id, onboarding_completed, created_at, last_active_at')
      .eq('id', user.id)
      .single()

    if (error) throw error

    return NextResponse.json({ user: profile })
  } catch (error) {
    console.error('Error fetching user profile:', error)
    return NextResponse.json(
      { error: 'Failed to fetch user profile' },
      { status: 500 }
    )
  }
}

// PUT - Update user profile
export async function PUT(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const {
      full_name,
      phone,
      city,
      country,
      avatar_url,
      language,
      notifications_email,
      notifications_push,
      notifications_telegram,
      telegram_username,
    } = body

    // Build update object with only provided fields
    const updateData: Record<string, unknown> = {}

    if (full_name !== undefined) updateData.full_name = full_name
    if (phone !== undefined) updateData.phone = phone
    if (city !== undefined) updateData.city = city
    if (country !== undefined) updateData.country = country
    if (avatar_url !== undefined) updateData.avatar_url = avatar_url
    if (language !== undefined) updateData.language = language
    if (notifications_email !== undefined) updateData.notifications_email = notifications_email
    if (notifications_push !== undefined) updateData.notifications_push = notifications_push
    if (notifications_telegram !== undefined) updateData.notifications_telegram = notifications_telegram
    if (telegram_username !== undefined) updateData.telegram_username = telegram_username

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 })
    }

    // Check if notifications_email is being toggled on
    let wasEmailOff = false
    if (notifications_email === true) {
      const { data: current } = await adminClient
        .from('users')
        .select('notifications_email')
        .eq('id', user.id)
        .single()
      wasEmailOff = !current?.notifications_email
    }

    const { data: profile, error } = await adminClient
      .from('users')
      .update(updateData)
      .eq('id', user.id)
      .select()
      .single()

    if (error) throw error

    // Send welcome email when notifications are first enabled
    if (wasEmailOff && notifications_email === true && user.email) {
      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://nativo.eu'
      sendEmail({
        to: user.email,
        subject: 'Nativo — \u0414\u044f\u043a\u0443\u0454\u043c\u043e \u0437\u0430 \u043f\u0456\u0434\u043f\u0438\u0441\u043a\u0443!',
        html: `
          <div style="font-family: Inter, system-ui, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px 24px;">
            <div style="text-align: center; margin-bottom: 24px;">
              <div style="display: inline-block; background: linear-gradient(135deg, #4F46E5, #3B82F6); border-radius: 16px; padding: 12px 24px;">
                <span style="color: white; font-size: 20px; font-weight: 700;">Nativo</span>
              </div>
            </div>

            <h1 style="font-size: 22px; font-weight: 700; color: #111827; text-align: center; margin-bottom: 16px;">
              \u0414\u044f\u043a\u0443\u0454\u043c\u043e \u0437\u0430 \u043f\u0456\u0434\u043f\u0438\u0441\u043a\u0443 \u043d\u0430 \u0441\u043f\u043e\u0432\u0456\u0449\u0435\u043d\u043d\u044f! \u{1F389}
            </h1>

            <p style="font-size: 15px; color: #374151; line-height: 1.6; margin-bottom: 16px;">
              \u0412\u0456\u0442\u0430\u0454\u043c\u043e${profile?.full_name ? ', <b>' + profile.full_name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</b>' : ''}! \u0422\u0435\u043f\u0435\u0440 \u0432\u0438 \u0431\u0443\u0434\u0435\u0442\u0435 \u043e\u0442\u0440\u0438\u043c\u0443\u0432\u0430\u0442\u0438 \u0441\u043f\u043e\u0432\u0456\u0449\u0435\u043d\u043d\u044f \u043f\u0440\u043e \u043d\u043e\u0432\u0456 \u043f\u043e\u0432\u0456\u0434\u043e\u043c\u043b\u0435\u043d\u043d\u044f, \u0432\u0456\u0434\u0433\u0443\u043a\u0438 \u043d\u0430 \u0432\u0430\u0448\u0456 \u0437\u0430\u043f\u0438\u0442\u0438 \u0442\u0430 \u0456\u043d\u0448\u0456 \u0432\u0430\u0436\u043b\u0438\u0432\u0456 \u043e\u043d\u043e\u0432\u043b\u0435\u043d\u043d\u044f.
            </p>

            <div style="background: #FFF7ED; border: 1px solid #FED7AA; border-radius: 12px; padding: 16px; margin-bottom: 20px;">
              <p style="font-size: 14px; color: #92400E; margin: 0 0 8px 0; font-weight: 600;">
                \u{1F6A7} \u0421\u0435\u0440\u0432\u0456\u0441 \u0443 \u0442\u0435\u0441\u0442\u043e\u0432\u043e\u043c\u0443 \u0440\u0435\u0436\u0438\u043c\u0456
              </p>
              <p style="font-size: 13px; color: #78350F; line-height: 1.5; margin: 0;">
                Nativo \u0437\u0430\u0440\u0430\u0437 \u0430\u043a\u0442\u0438\u0432\u043d\u043e \u0440\u043e\u0437\u0432\u0438\u0432\u0430\u0454\u0442\u044c\u0441\u044f. \u0421\u043b\u0456\u0434\u043a\u0443\u0439\u0442\u0435 \u0437\u0430 \u043d\u0430\u0448\u043e\u044e \u0440\u043e\u0437\u0441\u0438\u043b\u043a\u043e\u044e, \u0449\u043e\u0431 \u043d\u0435 \u043f\u0440\u043e\u043f\u0443\u0441\u0442\u0438\u0442\u0438 \u043d\u043e\u0432\u0456 \u0444\u0443\u043d\u043a\u0446\u0456\u0457 \u0442\u0430 \u043e\u043d\u043e\u0432\u043b\u0435\u043d\u043d\u044f \u043f\u043b\u0430\u0442\u0444\u043e\u0440\u043c\u0438. \u041c\u0438 \u043f\u043e\u0441\u0442\u0456\u0439\u043d\u043e \u0434\u043e\u0434\u0430\u0454\u043c\u043e \u043d\u043e\u0432\u0456 \u043c\u043e\u0436\u043b\u0438\u0432\u043e\u0441\u0442\u0456 \u0434\u043b\u044f \u0437\u0440\u0443\u0447\u043d\u043e\u0433\u043e \u043f\u043e\u0448\u0443\u043a\u0443 \u0441\u043f\u0435\u0446\u0456\u0430\u043b\u0456\u0441\u0442\u0456\u0432.
              </p>
            </div>

            <p style="font-size: 14px; color: #374151; line-height: 1.6; margin-bottom: 20px;">
              \u0429\u043e \u0432\u0438 \u043e\u0442\u0440\u0438\u043c\u0443\u0432\u0430\u0442\u0438\u043c\u0435\u0442\u0435:
            </p>
            <ul style="font-size: 14px; color: #374151; line-height: 1.8; padding-left: 20px; margin-bottom: 24px;">
              <li>\u{1F4AC} \u041d\u043e\u0432\u0456 \u043f\u043e\u0432\u0456\u0434\u043e\u043c\u043b\u0435\u043d\u043d\u044f \u0432\u0456\u0434 \u043a\u043e\u0440\u0438\u0441\u0442\u0443\u0432\u0430\u0447\u0456\u0432</li>
              <li>\u2705 \u0412\u0456\u0434\u043f\u043e\u0432\u0456\u0434\u0456 \u043d\u0430 \u0432\u0430\u0448\u0456 \u0437\u0430\u043f\u0438\u0442\u0438</li>
              <li>\u2B50 \u041d\u043e\u0432\u0456 \u0432\u0456\u0434\u0433\u0443\u043a\u0438</li>
              <li>\u{1F4E2} \u0412\u0430\u0436\u043b\u0438\u0432\u0456 \u043e\u043d\u043e\u0432\u043b\u0435\u043d\u043d\u044f \u043f\u043b\u0430\u0442\u0444\u043e\u0440\u043c\u0438</li>
            </ul>

            <div style="text-align: center; margin-bottom: 24px;">
              <a href="${siteUrl}/providers" style="display: inline-block; background: #4F46E5; color: white; padding: 12px 28px; border-radius: 12px; text-decoration: none; font-weight: 600; font-size: 14px;">
                \u041f\u0435\u0440\u0435\u0439\u0442\u0438 \u043d\u0430 Nativo
              </a>
            </div>

            <hr style="border: none; border-top: 1px solid #E5E7EB; margin: 24px 0;" />
            <p style="font-size: 12px; color: #9CA3AF; text-align: center; line-height: 1.5;">
              \u0412\u0438 \u043e\u0442\u0440\u0438\u043c\u0430\u043b\u0438 \u0446\u0435\u0439 \u043b\u0438\u0441\u0442, \u0431\u043e \u043f\u0456\u0434\u043f\u0438\u0441\u0430\u043b\u0438\u0441\u044f \u043d\u0430 \u0441\u043f\u043e\u0432\u0456\u0449\u0435\u043d\u043d\u044f Nativo.<br />
              \u0412\u0456\u0434\u043a\u043b\u044e\u0447\u0438\u0442\u0438 \u043c\u043e\u0436\u043d\u0430 \u0443 <a href="${siteUrl}/profile" style="color: #6B7280;">\u043d\u0430\u043b\u0430\u0448\u0442\u0443\u0432\u0430\u043d\u043d\u044f\u0445 \u043f\u0440\u043e\u0444\u0456\u043b\u044e</a>.
            </p>
          </div>
        `,
      }).catch((err) => console.error('Welcome email error:', err))
    }

    return NextResponse.json({ user: profile })
  } catch (error) {
    console.error('Error updating user profile:', error)
    return NextResponse.json(
      { error: 'Failed to update user profile' },
      { status: 500 }
    )
  }
}
