import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const maxDuration = 30

export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const rl = rateLimit(req, RATE_LIMITS.ai, user.id)
    if (rl) return rl

    const OPENAI_KEY = process.env.OPENAI_API_KEY
    if (!OPENAI_KEY) return NextResponse.json({ error: 'AI not configured' }, { status: 503 })

    const { language = 'uk' } = await req.json()

    const admin = createAdminClient()

    // Get provider profile
    const { data: provider } = await admin
      .from('providers')
      .select('title, description, about_me, city, country, category_id, skills, rating, reviews_count, price_from, price_to, portfolio_urls, certificates, faq, languages_spoken, has_gewerbe, verification_status, categories(name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro)')
      .eq('user_id', user.id)
      .single()

    if (!provider) return NextResponse.json({ error: 'Provider not found' }, { status: 404 })

    const langNames: Record<string, string> = {
      uk: 'Ukrainian', ru: 'Russian', de: 'German', en: 'English',
    }

    const profileData = JSON.stringify({
      title: provider.title,
      description: provider.description,
      about_me: provider.about_me,
      city: provider.city,
      country: provider.country,
      category: (provider.categories as any)?.name_en || (provider.categories as any)?.name_uk,
      skills: provider.skills,
      rating: provider.rating,
      reviews: provider.reviews_count,
      price_from: provider.price_from,
      price_to: provider.price_to,
      has_portfolio: (provider.portfolio_urls || []).length > 0,
      has_certificates: (provider.certificates || []).length > 0,
      has_faq: Array.isArray(provider.faq) && provider.faq.length > 0,
      languages: provider.languages_spoken,
      has_gewerbe: provider.has_gewerbe,
      is_verified: provider.verification_status === 'approved',
    })

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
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
            content: `You analyze service provider profiles on Nativo marketplace and provide optimization suggestions. Respond ONLY with valid JSON (no markdown):
{
  "score": <0-100 profile completeness score>,
  "suggestions": [
    {"type": "title"|"description"|"about"|"portfolio"|"skills"|"pricing"|"faq"|"verification", "priority": "high"|"medium"|"low", "text": "<suggestion in ${langNames[language] || 'Ukrainian'}>"}
  ],
  "generated_description": "<optimized service description in ${langNames[language] || 'Ukrainian'}, 150-250 chars>"
}`,
          },
          {
            role: 'user',
            content: `Analyze this provider profile and suggest improvements:\n${profileData}`,
          },
        ],
        max_tokens: 800,
        temperature: 0.4,
      }),
    })

    if (!response.ok) return NextResponse.json({ error: 'AI analysis failed' }, { status: 502 })

    const data = await response.json()
    const content = data.choices?.[0]?.message?.content?.trim()
    if (!content) return NextResponse.json({ error: 'No response' }, { status: 502 })

    const jsonStr = content.replace(/^```json?\n?/, '').replace(/\n?```$/, '')
    const parsed = JSON.parse(jsonStr)

    return NextResponse.json({
      score: parsed.score || 0,
      suggestions: parsed.suggestions || [],
      generated_description: parsed.generated_description || '',
    })
  } catch (error) {
    console.error('Provider suggestions error:', error)
    return NextResponse.json({ error: 'Failed to analyze profile' }, { status: 500 })
  }
}
