import { NextResponse, NextRequest } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'

// PATCH - Update dispute (add evidence, admin resolve)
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
    const body = await req.json()

    // Get dispute with escrow
    const { data: dispute } = await supabase
      .from('disputes')
      .select('*, escrow_transactions(*)')
      .eq('id', id)
      .single() as { data: any }

    if (!dispute) {
      return NextResponse.json({ error: 'Dispute not found' }, { status: 404 })
    }

    const escrow = dispute.escrow_transactions as any

    // Check if user is admin for resolution actions
    const { data: userData } = await supabase
      .from('users')
      .select('is_admin')
      .eq('id', user.id)
      .single() as { data: { is_admin: boolean } | null }

    const isAdmin = userData?.is_admin === true
    const isParticipant = escrow.client_id === user.id || escrow.provider_id === user.id

    if (!isAdmin && !isParticipant) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
    }

    // Admin resolution
    if (body.action === 'resolve' && isAdmin) {
      const { resolution, resolution_type, resolution_amount } = body

      if (!resolution_type) {
        return NextResponse.json({ error: 'Resolution type required' }, { status: 400 })
      }

      const statusMap: Record<string, string> = {
        client: 'resolved_client',
        provider: 'resolved_provider',
        split: 'resolved_split',
      }

      const newStatus = statusMap[resolution_type] || 'closed'

      const { data, error } = await supabase
        .from('disputes')
        .update({
          status: newStatus,
          resolution: resolution || null,
          resolution_amount: resolution_amount || null,
          admin_id: user.id,
          admin_notes: body.admin_notes || null,
          resolved_at: new Date().toISOString(),
        } as never)
        .eq('id', id)
        .select()
        .single()

      if (error) throw error

      // Update escrow based on resolution
      let escrowStatus = 'refunded'
      if (resolution_type === 'provider') escrowStatus = 'released'
      else if (resolution_type === 'split') escrowStatus = 'released' // partial

      await supabase
        .from('escrow_transactions')
        .update({
          status: escrowStatus,
          ...(escrowStatus === 'released' ? { released_at: new Date().toISOString() } : {}),
          ...(escrowStatus === 'refunded' ? { refunded_at: new Date().toISOString() } : {}),
        } as never)
        .eq('id', dispute.escrow_id)

      // Notify both parties
      const notifications = [escrow.client_id, escrow.provider_id].map((uid: string) => ({
        user_id: uid,
        type: 'dispute_resolved',
        title: 'Dispute resolved',
        message: `The dispute has been resolved. ${resolution || ''}`.trim(),
        data: { dispute_id: id, resolution_type },
      }))

      await (supabase.from('notifications') as any).insert(notifications)

      return NextResponse.json(data)
    }

    // Add evidence (participant only)
    if (body.action === 'add_evidence' && isParticipant) {
      const { evidence_urls } = body

      if (!evidence_urls?.length) {
        return NextResponse.json({ error: 'Evidence URLs required' }, { status: 400 })
      }

      const existingUrls = dispute.evidence_urls || []
      const { data, error } = await supabase
        .from('disputes')
        .update({
          evidence_urls: [...existingUrls, ...evidence_urls],
        } as never)
        .eq('id', id)
        .select()
        .single()

      if (error) throw error

      return NextResponse.json(data)
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error updating dispute:', error)
    return NextResponse.json({ error: 'Failed to update dispute' }, { status: 500 })
  }
}
