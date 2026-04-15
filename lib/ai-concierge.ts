import { createAdminClient } from '@/lib/supabase/server'

interface ConciergeMessage {
  role: 'user' | 'assistant'
  content: string
}

interface ParsedIntent {
  category_id: number | null
  suggested_categories?: { id: number; name: string }[]
  suggested_new_categories?: string[]
  city: string | null
  language: string | null
  budget_max: number | null
  summary: string
  should_suggest_request?: boolean
}

interface ProviderResult {
  id: string
  name: string
  title: string
  city: string
  rating: number
  reviews_count: number
  price_from: number | null
  languages: string[]
}

export interface SuggestedCategory {
  id: number
  name: string
}

export interface ConciergeResponse {
  message: string
  providers: ProviderResult[]
  intent: ParsedIntent | null
  suggestedCategories: SuggestedCategory[]
  suggestedNewCategories: string[]
}

export async function processConciergMessage(
  userMessage: string,
  conversationHistory: ConciergeMessage[],
  userLanguage: string = 'uk'
): Promise<ConciergeResponse> {
  const OPENAI_KEY = process.env.OPENAI_API_KEY
  if (!OPENAI_KEY) {
    throw new Error('AI service not configured')
  }

  const supabase = createAdminClient()

  // Get categories
  const { data: categories } = await supabase
    .from('categories')
    .select('id, slug, name_uk, name_ru, name_en, name_de, name_tr, name_pl, name_ar, name_ro, parent_id')
    .eq('is_active', true)

  // Include slug so model has semantic English identifier alongside localized names
  const catList = (categories || [])
    .map(c => `${c.id}:${c.slug}=${c.name_uk}/${c.name_en}`)
    .join(', ')

  const langNames: Record<string, string> = {
    uk: 'Ukrainian', ru: 'Russian', de: 'German', en: 'English',
  }
  const langKey = `name_${userLanguage}` as string
  const targetLang = langNames[userLanguage] || 'Ukrainian'

  // Build conversation for OpenAI
  const messages = [
    {
      role: 'system' as const,
      content: `You are Nativo AI Concierge — an intelligent assistant for a marketplace where Ukrainian/Russian-speaking service providers in Europe offer personal and professional services to clients.

When a user describes a need, think through the following internally (never expose this reasoning or any step numbers to the user):

A) What specific task needs to be done? Who would be hired professionally for exactly this task?

B) Match to the category list by MEANING. The format is id:slug=name_uk/name_en (for internal use only — never show IDs, slugs, or this format to the user). A category matches ONLY when a specialist primarily working in that field would handle this exact task as their core service — not as a side skill.

Concrete scope rules you MUST follow:
- slug "it" (IT Services) = IT support, hardware repair, device setup, network config. It does NOT cover: web design, graphic design, app/software development, SEO, marketing, copywriting, UX.
- "cleaning" ≠ "interior design" or "renovation"
- "medicine" / "health" ≠ "psychology" or "coaching"
- "legal" ≠ "financial" or "accounting"

If the task falls in a creative, design, or development domain (web, graphic, app, marketing, content) and no exact category slug exists for it, set category_id: null — do NOT fall back to a generic IT or tech category.

Pick the single best matching category_id only when the match is specific and precise. Otherwise use null.

C) If no existing category fits well (or the match is only approximate), invent 1–3 concise new category names that would fit this platform. The platform serves individuals and families needing personal, home, professional, or everyday services in Europe. New categories should be short noun phrases (section-heading style), e.g. "Фотограф", "Психологічна підтримка", "Дизайн інтер'єру", "Бухгалтерія", "Веб-дизайн", "Масаж". Do NOT suggest a new category if an existing one already covers it well.

Available categories (id:slug=name_uk/name_en, internal reference only): ${catList}

Respond in ${targetLang}. Your user-facing response must be friendly and conversational — NEVER include step numbers, category IDs, slugs, or the id:slug=name format in the visible text. Mention category names naturally only when helpful. Always end your response with a JSON block in <json></json> tags:
<json>{
  "category_id": <number — best matching existing category id, or null if none fits well>,
  "suggested_categories": [{"id": <number>, "name": "<name in ${targetLang}>"}],
  "suggested_new_categories": ["<new category 1>", "<new category 2>"],
  "city": "<city or null>",
  "language": "<lang code or null>",
  "budget_max": <number or null>,
  "summary": "<short noun-phrase title, max 60 chars — e.g. 'IT-спеціаліст у Берліні', 'Прибирання квартири', 'Юридична консультація' — no filler like 'потрібен'/'шукаю'>",
  "should_suggest_request": <true if user describes a specific service need, false for general questions>
}</json>

JSON rules:
- suggested_categories: only existing categories that genuinely relate; empty [] if category_id already covers it
- suggested_new_categories: 1–3 new names when existing categories don't cover the need; empty [] when an existing category fits well
- summary: always a clean noun phrase, never a sentence
- should_suggest_request: true whenever user mentions needing any specific service
- Be friendly, concise, helpful. Ask a clarifying question only if the request is genuinely ambiguous.`,
    },
    ...conversationHistory.slice(-6).map(m => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    })),
    { role: 'user' as const, content: userMessage },
  ]

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 20000)

  const aiRes = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${OPENAI_KEY}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages,
      max_tokens: 600,
      temperature: 0.4,
    }),
    signal: controller.signal,
  })

  clearTimeout(timeoutId)

  if (!aiRes.ok) {
    const errorBody = await aiRes.text().catch(() => '')
    console.error('[concierge] OpenAI API error:', aiRes.status, errorBody.slice(0, 200))
    throw new Error(`AI API error: ${aiRes.status}`)
  }

  const aiData = await aiRes.json()
  const content = aiData.choices?.[0]?.message?.content?.trim()
  if (!content) throw new Error('Empty AI response')

  // Extract JSON intent from response
  let intent: ParsedIntent | null = null
  let displayMessage = content

  const jsonMatch = content.match(/<json>([\s\S]*?)<\/json>/)
  if (jsonMatch) {
    try {
      intent = JSON.parse(jsonMatch[1])
      displayMessage = content.replace(/<json>[\s\S]*?<\/json>/, '').trim()
    } catch {
      // JSON parse failed, keep full message
    }
  }

  // Build suggested categories from intent
  let suggestedCategories: SuggestedCategory[] = []
  if (intent?.suggested_categories?.length) {
    // Validate category IDs exist in our DB
    const validIds = new Set((categories || []).map(c => c.id))
    suggestedCategories = intent.suggested_categories
      .filter(sc => validIds.has(sc.id))
      .map(sc => {
        // Use the proper localized name from DB
        const dbCat = (categories || []).find(c => c.id === sc.id)
        const localizedName = dbCat?.[langKey as keyof typeof dbCat] || dbCat?.name_en || dbCat?.name_uk || sc.name
        return { id: sc.id, name: localizedName as string }
      })
  }

  // Search providers if we have a precise category match.
  // If the model suggested new categories it means the existing category is not a good fit —
  // in that case skip filtering by category_id to avoid showing unrelated providers.
  const hasPreciseCategoryMatch =
    !!intent?.category_id && !(intent?.suggested_new_categories?.length)

  let providers: ProviderResult[] = []
  if (intent && (hasPreciseCategoryMatch || intent.city)) {
    let query = supabase
      .from('providers')
      .select('id, title, city, rating, reviews_count, price_from, languages_spoken, users!providers_user_id_fkey(full_name)')
      .eq('is_active', true)
      .order('rating', { ascending: false })
      .limit(5)

    if (hasPreciseCategoryMatch) query = query.eq('category_id', intent.category_id)
    if (intent.city) query = query.ilike('city', `%${intent.city}%`)

    const { data } = await query

    providers = (data || []).map((p: any) => ({
      id: p.id,
      name: p.users?.full_name || 'Provider',
      title: p.title,
      city: p.city,
      rating: p.rating || 0,
      reviews_count: p.reviews_count || 0,
      price_from: p.price_from,
      languages: p.languages_spoken || [],
    }))
  }

  return {
    message: displayMessage,
    providers,
    intent,
    suggestedCategories,
    suggestedNewCategories: intent?.suggested_new_categories ?? [],
  }
}
