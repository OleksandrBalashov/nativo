import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'
import { processConciergMessage } from '@/lib/ai-concierge'
import { getServerSettings, settingBool } from '@/lib/settings'
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 30

export async function POST(req: NextRequest) {
  try {
    // Support both cookie-based auth (web) and Bearer token auth (mobile)
    const supabase = await createServerClient()
    let { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      const authHeader = req.headers.get('authorization')
      if (authHeader?.startsWith('Bearer ')) {
        const token = authHeader.slice(7)
        const admin = createAdminClient()
        const { data } = await admin.auth.getUser(token)
        user = data.user
      }
    }

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const rl = rateLimit(req, RATE_LIMITS.ai, user.id)
    if (rl) return rl

    // Check if AI concierge is enabled in platform settings
    const settings = await getServerSettings()
    if (!settingBool(settings, 'conciergeEnabled', true)) {
      return NextResponse.json({ error: 'AI Concierge is currently disabled' }, { status: 403 })
    }

    const { message, history = [], language = 'uk' } = await req.json()

    if (!message || typeof message !== 'string') {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 })
    }
    if (message.length > 2000) {
      return NextResponse.json({ error: 'Message too long' }, { status: 400 })
    }

    console.log('[concierge] Processing message for user:', user.id, 'lang:', language)

    const result = await processConciergMessage(message, history, language)

    console.log('[concierge] Response ready, providers found:', result.providers.length)

    return NextResponse.json({
      success: true,
      message: result.message,
      providers: result.providers,
      suggestedCategories: result.suggestedCategories,
      suggestedNewCategories: result.suggestedNewCategories ?? [],
      intent: result.intent ? {
        summary: result.intent.summary,
        city: result.intent.city,
        category_id: result.intent.category_id,
        budget_max: result.intent.budget_max,
        should_suggest_request: result.intent.should_suggest_request,
      } : null,
    })
  } catch (error: any) {
    console.error('[concierge] Error:', error?.message || error)
    return NextResponse.json(
      { error: error?.message || 'Concierge service error' },
      { status: 500 }
    )
  }
}
