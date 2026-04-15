import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { isValidEmail } from '@/lib/utils'
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit'

export async function POST(request: NextRequest) {
  try {
    // Apply rate limiting
    const rateLimitResponse = rateLimit(request, RATE_LIMITS.newsletter)
    if (rateLimitResponse) return rateLimitResponse

    const body = await request.json()
    const email = (body?.email || '').toLowerCase().trim()

    if (!isValidEmail(email)) {
      return NextResponse.json({ error: 'Invalid email' }, { status: 400 })
    }

    const adminClient = createAdminClient()

    const { data: existing } = await adminClient
      .from('notifications')
      .select('id')
      .eq('type', 'newsletter_subscribe')
      .eq('message', email)
      .maybeSingle()

    if (existing?.id) {
      return NextResponse.json({ success: true, already: true })
    }

    await adminClient.from('notifications').insert({
      user_id: null,
      type: 'newsletter_subscribe',
      title: 'Newsletter subscription',
      message: email,
      link: null,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Newsletter subscribe error:', error)
    return NextResponse.json({ error: 'Failed to subscribe' }, { status: 500 })
  }
}
