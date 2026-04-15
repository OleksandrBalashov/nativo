import { NextResponse, NextRequest } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'

// PATCH - Update escrow status (release, cancel, etc.)
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const { action } = await req.json()

    // Get current escrow
    const { data: escrow, error: fetchError } = await supabase
      .from('escrow_transactions')
      .select('*')
      .eq('id', id)
      .single() as { data: any; error: any }

    if (fetchError || !escrow) {
      return NextResponse.json({ error: 'Escrow not found' }, { status: 404 })
    }

    // Verify user is participant
    const isClient = escrow.client_id === user.id
    const isProvider = escrow.provider_id === user.id

    if (!isClient && !isProvider) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
    }

    switch (action) {
      case 'release': {
        // Only client can release funds
        if (!isClient) {
          return NextResponse.json({ error: 'Only the client can release funds' }, { status: 403 })
        }
        if (escrow.status !== 'funded') {
          return NextResponse.json({ error: 'Escrow must be in funded status to release' }, { status: 400 })
        }

        const { data, error } = await supabase
          .from('escrow_transactions')
          .update({
            status: 'released',
            released_at: new Date().toISOString(),
          } as never)
          .eq('id', id)
          .select()
          .single()

        if (error) throw error

        // Notify provider
        await (supabase.from('notifications') as any).insert({
          user_id: escrow.provider_id,
          type: 'escrow_released',
          title: 'Payment released',
          message: `The client has released ${escrow.amount} EUR. The funds are now available.`,
          data: { escrow_id: id, amount: escrow.amount },
        })

        return NextResponse.json(data)
      }

      case 'cancel': {
        // Only client can cancel if still pending/funded and no dispute
        if (!isClient) {
          return NextResponse.json({ error: 'Only the client can cancel escrow' }, { status: 403 })
        }
        if (!['pending', 'funded'].includes(escrow.status)) {
          return NextResponse.json({ error: 'Cannot cancel escrow in current status' }, { status: 400 })
        }

        const { data, error } = await supabase
          .from('escrow_transactions')
          .update({
            status: 'cancelled',
            cancelled_at: new Date().toISOString(),
          } as never)
          .eq('id', id)
          .select()
          .single()

        if (error) throw error

        // Notify provider
        await (supabase.from('notifications') as any).insert({
          user_id: escrow.provider_id,
          type: 'escrow_cancelled',
          title: 'Escrow cancelled',
          message: `The client has cancelled the escrow of ${escrow.amount} EUR.`,
          data: { escrow_id: id },
        })

        return NextResponse.json(data)
      }

      case 'dispute': {
        // Either party can dispute
        if (escrow.status !== 'funded') {
          return NextResponse.json({ error: 'Can only dispute funded escrow' }, { status: 400 })
        }

        const { data, error } = await supabase
          .from('escrow_transactions')
          .update({
            status: 'disputed',
            disputed_at: new Date().toISOString(),
          } as never)
          .eq('id', id)
          .select()
          .single()

        if (error) throw error

        return NextResponse.json(data)
      }

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }
  } catch (error) {
    console.error('Error updating escrow:', error)
    return NextResponse.json({ error: 'Failed to update escrow' }, { status: 500 })
  }
}

// GET - Get single escrow with details
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    const { data, error } = await supabase
      .from('escrow_transactions')
      .select('*, disputes(*)')
      .eq('id', id)
      .single() as { data: any; error: any }

    if (error || !data) {
      return NextResponse.json({ error: 'Escrow not found' }, { status: 404 })
    }

    // Verify user is participant
    if (data.client_id !== user.id && data.provider_id !== user.id) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('Error fetching escrow:', error)
    return NextResponse.json({ error: 'Failed to fetch escrow' }, { status: 500 })
  }
}
