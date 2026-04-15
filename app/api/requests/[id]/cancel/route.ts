import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'
import { notifyUser } from '@/lib/notifications'

// POST - Cancel a request
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get the request
    const { data: req } = await supabase
      .from('requests')
      .select('*')
      .eq('id', params.id)
      .single() as { data: { id: string; user_id: string; status: string; title: string } | null }

    if (!req) {
      return NextResponse.json({ error: 'Request not found' }, { status: 404 })
    }

    // Check if user owns the request
    if (req.user_id !== user.id) {
      return NextResponse.json(
        { error: 'You can only cancel your own requests' },
        { status: 403 }
      )
    }

    // Check if request can be cancelled (only open or in_progress)
    if (!['open', 'in_progress'].includes(req.status)) {
      return NextResponse.json(
        { error: 'Only open or in-progress requests can be cancelled' },
        { status: 400 }
      )
    }

    // Update request status
    const { error: updateError } = await adminClient
      .from('requests')
      .update({ status: 'cancelled' })
      .eq('id', params.id)

    if (updateError) throw updateError

    // If request was in progress, notify the accepted provider
    if (req.status === 'in_progress') {
      const { data: acceptedResponse } = await adminClient
        .from('responses')
        .select('provider:providers(user_id)')
        .eq('request_id', params.id)
        .eq('is_accepted', true)
        .single()

      if (acceptedResponse) {
        await notifyUser({
          userId: (acceptedResponse.provider as unknown as { user_id: string }).user_id,
          type: 'request_cancelled',
          title: 'Замовлення скасовано',
          message: `Замовник скасував замовлення "${req.title}"`,
          link: `/requests/${params.id}`,
          titleKey: 'notifications.types.requestCancelled.title',
          messageKey: 'notifications.types.requestCancelled.message',
          params: { requestTitle: req.title },
        })
      }
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error cancelling request:', error)
    return NextResponse.json(
      { error: 'Failed to cancel request' },
      { status: 500 }
    )
  }
}
