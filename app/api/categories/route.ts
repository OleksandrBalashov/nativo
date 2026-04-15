import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'

// GET - List all active categories
export async function GET() {
  try {
    const supabase = await createServerClient()

    const { data: categories, error } = await supabase
      .from('categories')
      .select('id, slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro, icon, parent_id, sort_order')
      .eq('is_active', true)
      .order('sort_order')

    if (error) throw error

    return NextResponse.json({ data: categories || [] })
  } catch (error) {
    console.error('Error fetching categories:', error)
    return NextResponse.json({ error: 'Failed to fetch categories' }, { status: 500 })
  }
}
