import { NextRequest, NextResponse } from 'next/server'
import { checkIsAdmin, createAdminClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'
export const maxDuration = 60

// POST - Generate AI content for SEO landing pages
export async function POST(req: NextRequest) {
  try {
    const { isAdmin } = await checkIsAdmin()
    if (!isAdmin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const OPENAI_API_KEY = process.env.OPENAI_API_KEY
    if (!OPENAI_API_KEY) {
      return NextResponse.json({ error: 'AI service not configured' }, { status: 503 })
    }

    const { limit = 10 } = await req.json().catch(() => ({}))

    const supabase = createAdminClient()

    // Fetch only pages without content (or very thin content)
    const { data: pages, error: fetchError } = await supabase
      .from('seo_landing_pages')
      .select('id, slug, title, h1, city, country, category_id, language, content, meta_description')
      .eq('is_published', true)
      .or('content.is.null,content.eq.')
      .order('updated_at', { ascending: true })
      .limit(Math.min(limit, 15))

    if (fetchError) {
      return NextResponse.json({ error: fetchError.message }, { status: 500 })
    }

    if (!pages || pages.length === 0) {
      return NextResponse.json({ message: 'No pages to generate', generated: 0 })
    }

    // Get categories for context
    const { data: categories } = await supabase
      .from('categories')
      .select('id, slug, name_uk, name_en, name_de, name_ru, name_tr, name_pl, name_ar, name_ro')

    const categoryMap = new Map(
      (categories || []).map(c => [c.id, c])
    )

    const langNames: Record<string, string> = {
      uk: 'Ukrainian', ru: 'Russian', de: 'German', en: 'English',
      pl: 'Polish', tr: 'Turkish', ro: 'Romanian', ar: 'Arabic',
    }

    let generated = 0
    const errors: string[] = []

    for (const page of pages) {
      try {
        const category = page.category_id ? categoryMap.get(page.category_id) : null
        const categoryName = category
          ? (category[`name_${page.language}` as keyof typeof category] || category.name_en || category.name_uk)
          : 'home services'
        const targetLang = langNames[page.language || 'uk'] || 'Ukrainian'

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
                content: `You are an SEO content writer for Nativo — a European marketplace where immigrant specialists offer services to their own language communities. The core idea: migrants in Europe can find verified specialists who speak their native language, understand their culture, and have verified documents (ID, Gewerbeschein).

Nativo serves 8 language communities: Ukrainian, Russian, German, English, Polish, Turkish, Romanian, Arabic — across 10+ European countries.

The KEY differentiator is NOT price or speed — it is LANGUAGE and CULTURAL TRUST. A Turkish migrant in Düsseldorf prefers a Turkish-speaking plumber because there is no language barrier, no cultural misunderstanding, and the specialist is verified on the platform.

Write content ALWAYS in the target language of the page. Speak directly to migrants of that community living in that city/country. The tone should be warm, trustworthy, community-oriented.

Output ONLY valid JSON (no markdown):
{
  "content": "<HTML content, 400-600 words, using <h2>, <h3>, <p>, <ul>, <li> tags>",
  "meta_description": "<SEO meta description, 150-160 chars, in the target language>"
}`,
              },
              {
                role: 'user',
                content: `Write SEO landing page content in ${targetLang} for:
- Service: ${categoryName}
- City: ${page.city || 'the region'}
- Country: ${page.country}
- Page H1: ${page.h1}

Structure:
1. Opening: address the reader as a ${targetLang}-speaking migrant in ${page.city || page.country} who needs ${categoryName} — acknowledge the language barrier problem
2. Why a native-speaking specialist matters: communication without misunderstandings, trust within the community, shared cultural context
3. How Nativo verifies specialists: real documents (ID, business registration), ratings and reviews from real clients, profile with portfolio
4. What to expect when booking on Nativo: direct messaging in your language, transparent pricing, safe platform
5. FAQ (3 questions relevant to ${targetLang}-speaking migrants looking for ${categoryName} in ${page.city || page.country})

Write entirely in ${targetLang}. Do not mention other platforms. Do not use generic phrases like "we are the best" — be specific and helpful.`,
              },
            ],
            max_tokens: 1500,
            temperature: 0.7,
          }),
        })

        if (!response.ok) continue

        const data = await response.json()
        const raw = data.choices?.[0]?.message?.content?.trim()
        if (!raw) continue

        const jsonStr = raw.replace(/^```json?\n?/, '').replace(/\n?```$/, '')
        const parsed = JSON.parse(jsonStr)

        await supabase
          .from('seo_landing_pages')
          .update({
            content: parsed.content,
            meta_description: parsed.meta_description || page.meta_description,
            updated_at: new Date().toISOString(),
          } as never)
          .eq('id', page.id)

        generated++
      } catch (err) {
        errors.push(`${page.slug}: ${err instanceof Error ? err.message : 'Unknown error'}`)
      }
    }

    return NextResponse.json({
      generated,
      total: pages.length,
      errors: errors.length > 0 ? errors : undefined,
    })
  } catch (error) {
    console.error('SEO generation error:', error)
    return NextResponse.json({ error: 'Failed to generate SEO content' }, { status: 500 })
  }
}
