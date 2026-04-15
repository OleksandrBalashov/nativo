import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit'

// Allow large base64 image payloads (up to 4MB)
export const runtime = 'nodejs'
export const maxDuration = 30

// POST - Analyze photo and generate request fields
export async function POST(req: NextRequest) {
  try {
    // Try cookie auth first (web), then Authorization header (mobile)
    let user = null
    const authHeader = req.headers.get('authorization')

    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.slice(7)
      const supabaseWithToken = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        { global: { headers: { Authorization: `Bearer ${token}` } } }
      )
      const { data: { user: tokenUser } } = await supabaseWithToken.auth.getUser(token)
      user = tokenUser
    }

    if (!user) {
      const supabase = await createServerClient()
      const { data: { user: cookieUser } } = await supabase.auth.getUser()
      user = cookieUser
    }

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const rl = rateLimit(req, RATE_LIMITS.ai, user.id)
    if (rl) return rl

    const { image_url, language = 'uk' } = await req.json()

    if (!image_url) {
      return NextResponse.json({ error: 'image_url is required' }, { status: 400 })
    }

    const OPENAI_API_KEY = process.env.OPENAI_API_KEY
    if (!OPENAI_API_KEY) {
      return NextResponse.json({ error: 'AI service not configured' }, { status: 503 })
    }

    // Get categories for context
    const admin = createAdminClient()
    const { data: categories } = await admin
      .from('categories')
      .select('id, slug, name_uk, name_en, name_de, name_ru, name_tr, name_pl, name_ar, name_ro, parent_id')
      .eq('is_active', true)

    const categoryList = (categories || [])
      .filter(c => c.parent_id !== null)
      .map(c => `${c.id}: ${c.name_en || c.name_uk} (${c.slug})`)
      .join('\n')

    const langNames: Record<string, string> = {
      uk: 'Ukrainian', ru: 'Russian', de: 'German', en: 'English',
    }
    const targetLang = langNames[language] || 'Ukrainian'

    // Call OpenAI Vision API
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: `You are a home services assistant for Nativo, a platform connecting Ukrainian/Russian-speaking service providers in Europe. Analyze photos of household problems and generate service request details.

Available service categories (id: name):
${categoryList}

Respond ONLY with valid JSON (no markdown, no code blocks):
{
  "title": "Short title in ${targetLang} (max 60 chars)",
  "description": "Detailed description in ${targetLang} explaining what needs to be done (100-200 chars)",
  "category_id": <number from the list above, or null if unsure>,
  "urgency": "low" | "medium" | "high",
  "estimated_price_from": <number in EUR or null>,
  "estimated_price_to": <number in EUR or null>,
  "detected_issue": "Brief English description of what's in the photo"
}`,
          },
          {
            role: 'user',
            content: [
              { type: 'text', text: `Analyze this photo and generate a service request in ${targetLang}. What work needs to be done?` },
              { type: 'image_url', image_url: { url: image_url, detail: 'low' } },
            ],
          },
        ],
        max_tokens: 500,
        temperature: 0.3,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('OpenAI API error:', errorText)
      return NextResponse.json({ error: 'AI analysis failed' }, { status: 502 })
    }

    const data = await response.json()
    const content = data.choices?.[0]?.message?.content?.trim()

    if (!content) {
      return NextResponse.json({ error: 'No AI response' }, { status: 502 })
    }

    // Parse JSON response (handle potential markdown wrapping)
    let parsed
    try {
      const jsonStr = content.replace(/^```json?\n?/, '').replace(/\n?```$/, '')
      parsed = JSON.parse(jsonStr)
    } catch {
      console.error('Failed to parse AI response:', content)
      return NextResponse.json({ error: 'Failed to parse AI response' }, { status: 502 })
    }

    return NextResponse.json({
      success: true,
      suggestion: {
        title: parsed.title || '',
        description: parsed.description || '',
        category_id: parsed.category_id || null,
        is_urgent: parsed.urgency === 'high',
        estimated_price_from: parsed.estimated_price_from || null,
        estimated_price_to: parsed.estimated_price_to || null,
        detected_issue: parsed.detected_issue || '',
      },
    })
  } catch (error) {
    console.error('Photo-to-request error:', error)
    return NextResponse.json({ error: 'Failed to analyze photo' }, { status: 500 })
  }
}
