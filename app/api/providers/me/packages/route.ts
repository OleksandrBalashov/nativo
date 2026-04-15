import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'

// GET - Get current provider's packages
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
      .single() as { data: { id: string } | null }

    if (!provider) {
      return NextResponse.json({ packages: [] })
    }

    const { data: packages } = await (supabase as any)
      .from('service_packages')
      .select('*')
      .eq('provider_id', provider.id)
      .order('sort_order')

    return NextResponse.json({ packages: packages || [] })
  } catch (error) {
    console.error('Error fetching packages:', error)
    return NextResponse.json({ error: 'Failed to fetch packages' }, { status: 500 })
  }
}

// POST - Create or update a package
export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: provider } = await supabase
      .from('providers')
      .select('id, currency')
      .eq('user_id', user.id)
      .single() as { data: { id: string; currency: string } | null }

    if (!provider) {
      return NextResponse.json({ error: 'Provider profile not found' }, { status: 404 })
    }

    const body = await request.json()
    const { id, tier, title, description, price, delivery_time, features } = body

    if (!tier || !title || !price) {
      return NextResponse.json({ error: 'tier, title, and price are required' }, { status: 400 })
    }

    if (!['basic', 'standard', 'premium'].includes(tier)) {
      return NextResponse.json({ error: 'Invalid tier' }, { status: 400 })
    }

    const sortOrder = tier === 'basic' ? 0 : tier === 'standard' ? 1 : 2

    const packageData = {
      provider_id: provider.id,
      tier,
      title: title.trim(),
      description: description?.trim() || null,
      price: parseFloat(price),
      currency: provider.currency || 'EUR',
      delivery_time: delivery_time?.trim() || null,
      features: Array.isArray(features) ? features.filter((f: string) => f.trim()) : [],
      sort_order: sortOrder,
      is_active: true,
    }

    if (id) {
      // Update existing
      const { data, error } = await (supabase as any)
        .from('service_packages')
        .update(packageData)
        .eq('id', id)
        .eq('provider_id', provider.id)
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ package: data })
    } else {
      // Insert new (upsert on provider_id + tier)
      const { data, error } = await (supabase as any)
        .from('service_packages')
        .upsert(packageData, { onConflict: 'provider_id,tier' })
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ package: data })
    }
  } catch (error) {
    console.error('Error saving package:', error)
    return NextResponse.json({ error: 'Failed to save package' }, { status: 500 })
  }
}

// DELETE - Delete a package
export async function DELETE(request: NextRequest) {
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
      .single() as { data: { id: string } | null }

    if (!provider) {
      return NextResponse.json({ error: 'Provider profile not found' }, { status: 404 })
    }

    const url = new URL(request.url)
    const packageId = url.searchParams.get('id')
    const tier = url.searchParams.get('tier')

    if (packageId) {
      await (supabase as any)
        .from('service_packages')
        .delete()
        .eq('id', packageId)
        .eq('provider_id', provider.id)
    } else if (tier) {
      await (supabase as any)
        .from('service_packages')
        .delete()
        .eq('tier', tier)
        .eq('provider_id', provider.id)
    } else {
      return NextResponse.json({ error: 'id or tier required' }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting package:', error)
    return NextResponse.json({ error: 'Failed to delete package' }, { status: 500 })
  }
}
