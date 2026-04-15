import { NextResponse, NextRequest } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'

// POST - Create escrow transaction
export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { request_id, response_id, booking_id, provider_id, amount, description } = await req.json()

    if (!provider_id || !amount || amount <= 0) {
      return NextResponse.json({ error: 'Provider ID and positive amount are required' }, { status: 400 })
    }

    // Validate amount limits
    if (typeof amount !== 'number' || !isFinite(amount) || amount > 50000) {
      return NextResponse.json({ error: 'Amount must be between 0.01 and 50,000 EUR' }, { status: 400 })
    }

    // Look up the provider's user_id
    const { data: provider } = await supabase
      .from('providers')
      .select('user_id')
      .eq('id', provider_id)
      .single() as { data: { user_id: string } | null }

    if (!provider) {
      return NextResponse.json({ error: 'Provider not found' }, { status: 404 })
    }

    // Auto-release after 7 days
    const autoReleaseDate = new Date()
    autoReleaseDate.setDate(autoReleaseDate.getDate() + 7)

    const { data: escrow, error } = await (supabase
      .from('escrow_transactions') as any)
      .insert({
        request_id: request_id || null,
        response_id: response_id || null,
        booking_id: booking_id || null,
        client_id: user.id,
        provider_id: provider.user_id,
        amount,
        description: description || null,
        status: 'funded',
        funded_at: new Date().toISOString(),
        auto_release_at: autoReleaseDate.toISOString(),
      })
      .select()
      .single()

    if (error) throw error

    // Notify the provider
    await (supabase.from('notifications') as any).insert({
      user_id: provider.user_id,
      type: 'escrow_created',
      title: 'Escrow payment received',
      message: `A client has deposited ${amount} EUR in escrow for your service.`,
      link: request_id ? `/requests/${request_id}` : null,
      data: { escrow_id: escrow.id, amount },
    })

    return NextResponse.json(escrow, { status: 201 })
  } catch (error) {
    console.error('Error creating escrow:', error)
    return NextResponse.json({ error: 'Failed to create escrow' }, { status: 500 })
  }
}

// GET - List user's escrow transactions
export async function GET(req: NextRequest) {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const role = searchParams.get('role') // 'client' or 'provider'
    const status = searchParams.get('status')

    let query = supabase
      .from('escrow_transactions')
      .select('*, disputes(*)')
      .order('created_at', { ascending: false }) as any

    if (role === 'provider') {
      query = query.eq('provider_id', user.id)
    } else if (role === 'client') {
      query = query.eq('client_id', user.id)
    } else {
      query = query.or(`client_id.eq.${user.id},provider_id.eq.${user.id}`)
    }

    if (status) {
      query = query.eq('status', status)
    }

    const { data, error } = await query

    if (error) throw error

    return NextResponse.json({ data: data || [] })
  } catch (error) {
    console.error('Error fetching escrows:', error)
    return NextResponse.json({ error: 'Failed to fetch escrows' }, { status: 500 })
  }
}
