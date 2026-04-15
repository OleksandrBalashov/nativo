import { NextResponse, NextRequest } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'

// POST - Open a dispute
export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { escrow_id, reason, description, evidence_urls } = await req.json()

    if (!escrow_id || !reason) {
      return NextResponse.json({ error: 'Escrow ID and reason are required' }, { status: 400 })
    }

    // Verify user is a party to this escrow
    const { data: escrow } = await supabase
      .from('escrow_transactions')
      .select('*')
      .eq('id', escrow_id)
      .single() as { data: any }

    if (!escrow) {
      return NextResponse.json({ error: 'Escrow not found' }, { status: 404 })
    }

    if (escrow.client_id !== user.id && escrow.provider_id !== user.id) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
    }

    if (escrow.status !== 'funded') {
      return NextResponse.json({ error: 'Can only dispute funded escrow transactions' }, { status: 400 })
    }

    // Check if dispute already exists
    const { data: existingDispute } = await supabase
      .from('disputes')
      .select('id')
      .eq('escrow_id', escrow_id)
      .in('status', ['open', 'under_review'])
      .single()

    if (existingDispute) {
      return NextResponse.json({ error: 'An active dispute already exists for this escrow' }, { status: 409 })
    }

    // Update escrow status to disputed
    await supabase
      .from('escrow_transactions')
      .update({
        status: 'disputed',
        disputed_at: new Date().toISOString(),
      } as never)
      .eq('id', escrow_id)

    // Create the dispute
    const { data: dispute, error } = await (supabase
      .from('disputes') as any)
      .insert({
        escrow_id,
        opened_by: user.id,
        reason,
        description: description || null,
        evidence_urls: evidence_urls || [],
      })
      .select()
      .single()

    if (error) throw error

    // Notify the other party
    const otherPartyId = escrow.client_id === user.id ? escrow.provider_id : escrow.client_id
    await (supabase.from('notifications') as any).insert({
      user_id: otherPartyId,
      type: 'dispute_opened',
      title: 'Dispute opened',
      message: `A dispute has been opened regarding escrow of ${escrow.amount} EUR. Reason: ${reason}`,
      data: { dispute_id: dispute.id, escrow_id },
    })

    return NextResponse.json(dispute, { status: 201 })
  } catch (error) {
    console.error('Error creating dispute:', error)
    return NextResponse.json({ error: 'Failed to create dispute' }, { status: 500 })
  }
}

// GET - List user's disputes
export async function GET(req: NextRequest) {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data, error } = await supabase
      .from('disputes')
      .select('*, escrow_transactions(*)')
      .eq('opened_by', user.id)
      .order('created_at', { ascending: false })

    if (error) throw error

    return NextResponse.json({ data: data || [] })
  } catch (error) {
    console.error('Error fetching disputes:', error)
    return NextResponse.json({ error: 'Failed to fetch disputes' }, { status: 500 })
  }
}
