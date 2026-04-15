import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { detectCategoriesFromText } from '@/lib/category-detect'

// POST - Detect category from text description
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { text } = body

    if (!text || text.length < 3) {
      return NextResponse.json({ categories: [] })
    }

    // Get suggestions from keyword matching
    const suggestions = detectCategoriesFromText(text, 3)

    if (suggestions.length === 0) {
      return NextResponse.json({ categories: [] })
    }

    // Look up full category info from DB
    const supabase = await createServerClient()
    const slugs = suggestions.map(s => s.slug)

    const { data: categories } = await supabase
      .from('categories')
      .select('id, slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro, icon')
      .in('slug', slugs)
      .eq('is_active', true)

    if (!categories) {
      return NextResponse.json({ categories: [] })
    }

    // Sort by original score order
    const slugOrder = new Map(slugs.map((slug, i) => [slug, i]))
    const sorted = categories.sort((a: any, b: any) =>
      (slugOrder.get(a.slug) ?? 99) - (slugOrder.get(b.slug) ?? 99)
    )

    return NextResponse.json({ categories: sorted })
  } catch (error) {
    console.error('Error detecting category:', error)
    return NextResponse.json({ categories: [] })
  }
}
