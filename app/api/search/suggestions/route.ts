import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'

// GET - Search suggestions for autocomplete
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const query = searchParams.get('q')

    if (!query || query.trim().length < 2) {
      return NextResponse.json({ suggestions: [] })
    }

    const supabase = await createServerClient()
    const sanitized = query.trim().replace(/[%_,.()"'\\]/g, '').slice(0, 100)

    if (sanitized.length < 2) {
      return NextResponse.json({ suggestions: [] })
    }

    // Try RPC first (if the function exists)
    try {
      const { data: rpcResults, error: rpcError } = await (supabase as any)
        .rpc('get_search_suggestions', {
          query_text: sanitized,
          max_results: 8,
        })

      if (!rpcError && rpcResults) {
        const suggestions = rpcResults.map((r: any) => ({
          text: r.suggestion_text,
          type: r.suggestion_type,
          count: Number(r.match_count),
        }))

        return NextResponse.json({ suggestions })
      }
    } catch {
      // RPC not available, fallback below
    }

    // Fallback: simple category + provider name + skill suggestions
    const [categoryResults, providerResults, skillResults] = await Promise.all([
      supabase
        .from('categories')
        .select('name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro, slug')
        .eq('is_active', true)
        .not('parent_id', 'is', null)
        .or(`name_uk.ilike.%${sanitized}%,name_ru.ilike.%${sanitized}%,name_de.ilike.%${sanitized}%,name_en.ilike.%${sanitized}%`)
        .limit(4),
      supabase
        .from('providers')
        .select('title, rating, city')
        .eq('is_active', true)
        .or(`title.ilike.%${sanitized}%,description.ilike.%${sanitized}%`)
        .order('rating', { ascending: false })
        .limit(4),
      (supabase as any)
        .from('providers')
        .select('skills')
        .eq('is_active', true)
        .not('skills', 'is', null)
        .limit(50),
    ])

    // Extract unique matching skills
    const matchingSkills = new Set<string>()
    ;(skillResults.data || []).forEach((p: any) => {
      ;(p.skills || []).forEach((s: string) => {
        if (s.toLowerCase().includes(sanitized.toLowerCase())) {
          matchingSkills.add(s)
        }
      })
    })

    const suggestions = [
      ...(categoryResults.data || []).map((c: any) => ({
        text: c.name_uk,
        type: 'category' as const,
        slug: c.slug,
      })),
      ...(providerResults.data || []).map((p: any) => ({
        text: p.title,
        type: 'provider' as const,
      })),
      ...Array.from(matchingSkills).slice(0, 3).map((s) => ({
        text: s,
        type: 'skill' as const,
      })),
    ]

    return NextResponse.json({ suggestions })
  } catch (error) {
    console.error('Error fetching suggestions:', error)
    return NextResponse.json({ suggestions: [] })
  }
}
