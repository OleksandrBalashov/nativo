import { NextResponse, NextRequest } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'

// POST - Import Google reviews for a provider (provider themselves or admin)
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    // Check provider exists and user is the owner
    const { data: provider } = await adminClient
      .from('providers')
      .select('id, user_id, google_place_id')
      .eq('id', id)
      .single()

    if (!provider) {
      return NextResponse.json({ error: 'Provider not found' }, { status: 404 })
    }

    if (provider.user_id !== user.id) {
      // Check if admin
      const { data: userData } = await adminClient
        .from('users')
        .select('is_admin')
        .eq('id', user.id)
        .single()

      if (!userData?.is_admin) {
        return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
      }
    }

    const body = await req.json()
    const { google_place_id, reviews } = body

    // Update provider's google_place_id if provided
    if (google_place_id) {
      await adminClient
        .from('providers')
        .update({ google_place_id })
        .eq('id', id)
    }

    // Import reviews if provided (manually or from Google API proxy)
    if (reviews && Array.isArray(reviews)) {
      const reviewInserts = reviews.map((r: any) => ({
        provider_id: id,
        google_review_id: r.google_review_id || `manual_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        author_name: r.author_name,
        author_photo_url: r.author_photo_url || null,
        rating: r.rating,
        text: r.text || null,
        time: r.time || new Date().toISOString(),
        language: r.language || null,
      }))

      const { error } = await adminClient
        .from('google_reviews')
        .upsert(reviewInserts, { onConflict: 'provider_id,google_review_id' })

      if (error) throw error

      // Update provider's google stats
      const { data: stats } = await adminClient
        .from('google_reviews')
        .select('rating')
        .eq('provider_id', id)

      if (stats && stats.length > 0) {
        const avgRating = stats.reduce((sum: number, r: any) => sum + r.rating, 0) / stats.length
        await adminClient
          .from('providers')
          .update({
            google_rating: Math.round(avgRating * 10) / 10,
            google_reviews_count: stats.length,
          })
          .eq('id', id)
      }

      return NextResponse.json({
        imported: reviewInserts.length,
        total: stats?.length || reviewInserts.length,
      })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error importing Google reviews:', error)
    return NextResponse.json({ error: 'Failed to import reviews' }, { status: 500 })
  }
}

// GET - Get Google reviews for a provider
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createServerClient()
    const { id } = await params

    const { data, error } = await supabase
      .from('google_reviews')
      .select('*')
      .eq('provider_id', id)
      .order('time', { ascending: false })
      .limit(10)

    if (error) {
      // Table may not exist yet
      return NextResponse.json({ data: [] })
    }

    return NextResponse.json({ data: data || [] })
  } catch (error) {
    console.error('Error fetching Google reviews:', error)
    return NextResponse.json({ data: [] })
  }
}
