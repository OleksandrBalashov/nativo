import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'

// GET - Get current provider's before/after pairs
export async function GET() {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: provider } = await supabase
      .from('providers')
      .select('id')
      .eq('user_id', user.id)
      .single() as { data: { id: number } | null }

    if (!provider) {
      return NextResponse.json({ pairs: [] })
    }

    const { data: pairs } = await supabase
      .from('provider_portfolio_pairs')
      .select('*')
      .eq('provider_id', provider.id)
      .order('sort_order')

    return NextResponse.json({ pairs: pairs || [] })
  } catch (error) {
    console.error('Error fetching portfolio pairs:', error)
    return NextResponse.json({ error: 'Failed to fetch portfolio pairs' }, { status: 500 })
  }
}

// POST - Add a new before/after pair
export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: provider } = await supabase
      .from('providers')
      .select('id')
      .eq('user_id', user.id)
      .single() as { data: { id: number } | null }

    if (!provider) {
      return NextResponse.json({ error: 'Provider profile not found' }, { status: 404 })
    }

    const body = await request.json()
    const { before_image_url, after_image_url, caption } = body

    if (!before_image_url || !after_image_url) {
      return NextResponse.json({ error: 'Both before and after images are required' }, { status: 400 })
    }

    // Get current max sort_order
    const { data: existing } = await supabase
      .from('provider_portfolio_pairs')
      .select('sort_order')
      .eq('provider_id', provider.id)
      .order('sort_order', { ascending: false })
      .limit(1)

    const nextOrder = existing && existing.length > 0 ? (existing[0] as any).sort_order + 1 : 0

    const { data: pair, error } = await (adminClient
      .from('provider_portfolio_pairs') as any)
      .insert({
        provider_id: provider.id,
        before_image_url,
        after_image_url,
        caption: caption || null,
        sort_order: nextOrder,
      })
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ pair })
  } catch (error) {
    console.error('Error creating portfolio pair:', error)
    return NextResponse.json({ error: 'Failed to create portfolio pair' }, { status: 500 })
  }
}

// DELETE - Remove a before/after pair
export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const pairId = searchParams.get('id')

    if (!pairId) {
      return NextResponse.json({ error: 'Pair ID is required' }, { status: 400 })
    }

    // Verify ownership
    const { data: provider } = await supabase
      .from('providers')
      .select('id')
      .eq('user_id', user.id)
      .single() as { data: { id: number } | null }

    if (!provider) {
      return NextResponse.json({ error: 'Provider profile not found' }, { status: 404 })
    }

    const { error } = await adminClient
      .from('provider_portfolio_pairs')
      .delete()
      .eq('id', pairId)
      .eq('provider_id', provider.id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting portfolio pair:', error)
    return NextResponse.json({ error: 'Failed to delete portfolio pair' }, { status: 500 })
  }
}
