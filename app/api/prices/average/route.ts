import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'

// GET - Get average prices by category, optionally filtered by city
export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const { searchParams } = new URL(request.url)

    const categorySlug = searchParams.get('category')
    const city = searchParams.get('city')

    // Try materialized view first, fall back to direct query
    let query = supabase
      .from('providers')
      .select('category_id, price_from, price_to, city, categories(id, slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro, icon)')
      .eq('is_active', true)
      .not('price_from', 'is', null)
      .gt('price_from', 0)

    if (categorySlug) {
      const { data: cat } = await supabase
        .from('categories')
        .select('id')
        .eq('slug', categorySlug)
        .single() as { data: { id: number } | null }
      if (cat) {
        query = query.eq('category_id', cat.id)
      }
    }

    if (city) {
      query = query.eq('city', city)
    }

    const { data: providers } = await query.limit(500)

    if (!providers || providers.length === 0) {
      return NextResponse.json({ prices: [] })
    }

    // Aggregate prices by category
    const categoryMap = new Map<number, {
      category_id: number;
      category: any;
      prices_from: number[];
      prices_to: number[];
      cities: Set<string>;
    }>()

    for (const p of providers as any[]) {
      const catId = p.category_id
      if (!categoryMap.has(catId)) {
        categoryMap.set(catId, {
          category_id: catId,
          category: p.categories,
          prices_from: [],
          prices_to: [],
          cities: new Set(),
        })
      }
      const entry = categoryMap.get(catId)!
      if (p.price_from) entry.prices_from.push(p.price_from)
      if (p.price_to) entry.prices_to.push(p.price_to)
      entry.cities.add(p.city)
    }

    const prices = Array.from(categoryMap.values()).map(entry => {
      const avgFrom = entry.prices_from.length > 0
        ? Math.round(entry.prices_from.reduce((a, b) => a + b, 0) / entry.prices_from.length)
        : null
      const avgTo = entry.prices_to.length > 0
        ? Math.round(entry.prices_to.reduce((a, b) => a + b, 0) / entry.prices_to.length)
        : null
      const minPrice = entry.prices_from.length > 0
        ? Math.min(...entry.prices_from)
        : null
      const maxPrice = entry.prices_to.length > 0
        ? Math.max(...entry.prices_to)
        : null

      return {
        category_id: entry.category_id,
        category: entry.category,
        provider_count: entry.prices_from.length,
        avg_price_from: avgFrom,
        avg_price_to: avgTo,
        min_price: minPrice,
        max_price: maxPrice,
        city_count: entry.cities.size,
      }
    })

    // Sort by provider count descending
    prices.sort((a, b) => b.provider_count - a.provider_count)

    return NextResponse.json({ prices })
  } catch (error) {
    console.error('Error fetching average prices:', error)
    return NextResponse.json({ error: 'Failed to fetch prices' }, { status: 500 })
  }
}
