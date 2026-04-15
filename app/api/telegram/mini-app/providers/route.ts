import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'

// Public API for Telegram Mini App — no auth required
export async function GET(request: NextRequest) {
  try {
    const supabase = createAdminClient()
    const { searchParams } = new URL(request.url)

    const type = searchParams.get('type')

    // Return categories list
    if (type === 'categories') {
      const { data: categories, error } = await supabase
        .from('categories')
        .select('id, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro, slug, icon, parent_id')
        .order('sort_order', { ascending: true })

      if (error) throw error

      return NextResponse.json({ categories: categories || [] })
    }

    // Default: return providers list
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '20') || 20))
    const search = searchParams.get('q')?.trim()
    const categoryId = searchParams.get('category')

    let query = supabase
      .from('providers')
      .select(`
        id, title, city, rating, reviews_count, price_from, price_to, languages_spoken,
        users!providers_user_id_fkey(full_name, avatar_url),
        categories(name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro, slug)
      `)
      .eq('is_active', true)
      .order('rating', { ascending: false })
      .limit(limit)

    if (categoryId) {
      query = query.eq('category_id', parseInt(categoryId))
    }

    if (search && search.length > 0) {
      const sanitized = search.replace(/[%_]/g, '')
      query = query.or(`title.ilike.%${sanitized}%,description.ilike.%${sanitized}%`)
    }

    const { data: providers, error } = await query

    if (error) throw error

    return NextResponse.json({ providers: providers || [] })
  } catch (error) {
    console.error('Telegram Mini App API error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch data' },
      { status: 500 }
    )
  }
}
