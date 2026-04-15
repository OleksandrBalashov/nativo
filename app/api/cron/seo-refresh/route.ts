import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'
export const maxDuration = 60

// GET - Refresh provider counts on SEO pages (called by Vercel cron)
export async function GET(req: NextRequest) {
  // Verify cron secret
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createAdminClient()

  try {
    // Get all published SEO pages
    const { data: pages } = await supabase
      .from('seo_landing_pages')
      .select('id, city, country, category_id')
      .eq('is_published', true)

    if (!pages || pages.length === 0) {
      return NextResponse.json({ message: 'No pages to refresh', updated: 0 })
    }

    let updated = 0

    // Process in batches
    for (const page of pages) {
      let query = supabase
        .from('providers')
        .select('id', { count: 'exact', head: true })

      if (page.city) query = query.eq('city', page.city)
      if (page.country) query = query.eq('country', page.country)
      if (page.category_id) query = query.eq('category_id', page.category_id)

      const { count } = await query

      await supabase
        .from('seo_landing_pages')
        .update({ providers_count: count || 0, updated_at: new Date().toISOString() } as never)
        .eq('id', page.id)

      updated++
    }

    return NextResponse.json({ updated, total: pages.length })
  } catch (error) {
    console.error('SEO refresh error:', error)
    return NextResponse.json({ error: 'Failed to refresh SEO pages' }, { status: 500 })
  }
}
