import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'
import { notifyUser } from '@/lib/notifications'

// POST - Mark request as completed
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
        { error: 'You can only complete your own requests' },
        { status: 403 }
      )
    }

    // Check if request is in_progress
    if (req.status !== 'in_progress') {
      return NextResponse.json(
        { error: 'Only in-progress requests can be completed' },
        { status: 400 }
      )
    }

    // Update request status
    const { error: updateError } = await adminClient
      .from('requests')
      .update({ status: 'completed' })
      .eq('id', params.id)

    if (updateError) throw updateError

    // Get the accepted response and notify provider
    const { data: acceptedResponse } = await adminClient
      .from('responses')
      .select('provider:providers(user_id)')
      .eq('request_id', params.id)
      .eq('is_accepted', true)
      .single()

    if (acceptedResponse) {
      const providerUserId = (acceptedResponse.provider as any).user_id;
      await notifyUser({
        userId: providerUserId,
        type: 'request_completed',
        title: 'Замовлення виконано!',
        message: `Замовник підтвердив виконання замовлення "${req.title}"`,
        titleKey: 'notifications.requestCompleted.title',
        messageKey: 'notifications.requestCompleted.message',
        params: { title: req.title },
        link: `/requests/${params.id}`,
      })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error completing request:', error)
    return NextResponse.json(
      { error: 'Failed to complete request' },
      { status: 500 }
    )
  }
}
