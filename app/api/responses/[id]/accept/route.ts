import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'
import { notifyUser } from '@/lib/notifications'

// POST - Accept a response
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

    // Get the response with request info
    const { data: response } = await adminClient
      .from('responses')
      .select(`
        *,
        request:requests(id, user_id, title, status),
        provider:providers(id, user_id)
      `)
      .eq('id', params.id)
      .single() as { data: any }

    if (!response) {
      return NextResponse.json({ error: 'Response not found' }, { status: 404 })
    }

    // Check if user owns the request
    if (response.request?.user_id !== user.id) {
      return NextResponse.json(
        { error: 'You can only accept responses on your own requests' },
        { status: 403 }
      )
    }

    // Idempotency: if already accepted, return success without re-processing
    if (response.is_accepted) {
      return NextResponse.json({ success: true, conversation_id: null, already_accepted: true })
    }

    // Check request status: only allow accepting on open requests
    const requestStatus = response.request?.status || 'open';
    if (requestStatus !== 'open') {
      return NextResponse.json(
        { error: 'Can only accept responses on open requests' },
        { status: 400 }
      )
    }

    // Check if another response was already accepted for this request
    const { data: alreadyAccepted } = await adminClient
      .from('responses')
      .select('id')
      .eq('request_id', response.request_id)
      .eq('is_accepted', true)
      .limit(1)

    if (alreadyAccepted && alreadyAccepted.length > 0) {
      return NextResponse.json(
        { error: 'Another response has already been accepted for this request' },
        { status: 409 }
      )
    }

    // Mark response as accepted (with race condition guard)
    const { error: updateError, count: updateCount } = await adminClient
      .from('responses')
      .update({ is_accepted: true })
      .eq('id', params.id)
      .eq('is_accepted', false)

    if (updateError) throw updateError

    // If another request already accepted (race condition), return idempotent success
    if (updateCount === 0) {
      return NextResponse.json({ success: true, conversation_id: null, already_accepted: true })
    }

    // Update request status to in_progress
    await adminClient
      .from('requests')
      .update({ status: 'in_progress' })
      .eq('id', response.request_id)

    // Create conversation between user and provider
    const providerUserId = response.provider?.user_id
    if (!providerUserId) {
      return NextResponse.json({ error: 'Provider user not found' }, { status: 400 })
    }

    // Find existing conversation between these two users
    const { data: existingConvs } = await adminClient
      .from('conversations')
      .select('id, participant_1, participant_2')
      .or(`and(participant_1.eq.${user.id},participant_2.eq.${providerUserId}),and(participant_1.eq.${providerUserId},participant_2.eq.${user.id})`)

    const existingConv = existingConvs?.[0] as { id: string } | undefined

    let conversationId = existingConv?.id

    if (!existingConv) {
      const { data: newConv } = await adminClient
        .from('conversations')
        .insert({
          participant_1: user.id,
          participant_2: providerUserId,
          request_id: response.request_id,
        })
        .select()
        .single() as { data: { id: string } | null }

      conversationId = newConv?.id
    }

    // Seed initial message if conversation was created
    if (conversationId && !existingConv) {
      const systemMessage = `Замовник прийняв пропозицію. Можете обговорити деталі тут.`
      await adminClient.from('messages').insert({
        conversation_id: conversationId,
        sender_id: user.id,
        content: systemMessage,
        is_read: false,
      })

      await adminClient
        .from('conversations')
        .update({
          last_message: systemMessage,
          last_message_at: new Date().toISOString(),
        })
        .eq('id', conversationId)
    }

    // Create notification + send email/telegram
    if (response.provider?.user_id) {
      await notifyUser({
        userId: response.provider.user_id,
        type: 'response_accepted',
        title: 'Ваша пропозиція прийнята!',
        message: `Замовник прийняв вашу пропозицію на заявку "${response.request?.title}".`,
        link: `/messages/${conversationId}`,
        titleKey: 'notifications.types.responseAccepted.title',
        messageKey: 'notifications.types.responseAccepted.message',
        params: { requestTitle: response.request?.title || '' },
      })
    }

    return NextResponse.json({
      success: true,
      conversation_id: conversationId,
    })
  } catch (error) {
    console.error('Error accepting response:', error)
    return NextResponse.json(
      { error: 'Failed to accept response' },
      { status: 500 }
    )
  }
}
