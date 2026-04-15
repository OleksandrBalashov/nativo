import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { provider_id, request_id, otherUserId } = body

    // Determine the other user ID
    let targetUserId: string | null = otherUserId || null

    // If provider_id is provided, get the provider's user_id
    if (provider_id && !targetUserId) {
      const { data: provider, error: provErr } = await adminClient
        .from('providers')
        .select('user_id')
        .eq('id', provider_id)
        .single()

      if (provErr || !provider?.user_id) {
        console.error('Provider lookup failed:', provErr)
        return NextResponse.json({ error: 'Provider not found' }, { status: 404 })
      }
      targetUserId = provider.user_id
    }

    if (!targetUserId) {
      return NextResponse.json({ error: 'otherUserId or provider_id is required' }, { status: 400 })
    }

    // Don't allow conversation with yourself
    if (targetUserId === user.id) {
      return NextResponse.json({ error: 'Cannot start conversation with yourself' }, { status: 400 })
    }

    // Ensure both users exist in the public.users table (FK requirement)
    for (const uid of [user.id, targetUserId]) {
      const { data: existingUser } = await adminClient
        .from('users')
        .select('id')
        .eq('id', uid)
        .single()

      if (!existingUser) {
        // User exists in auth but not in public.users — create the row
        const { data: authData } = await adminClient.auth.admin.getUserById(uid)
        if (authData?.user) {
          const { error: upsertErr } = await adminClient.from('users').upsert({
            id: uid,
            email: authData.user.email || null,
            full_name: authData.user.user_metadata?.full_name || authData.user.user_metadata?.name || null,
            avatar_url: authData.user.user_metadata?.avatar_url || null,
          }, { onConflict: 'id' })
          if (upsertErr) {
            console.error(`Failed to upsert user ${uid}:`, upsertErr)
          }
        }
      }
    }

    // Find existing conversation
    const { data: existingConvs, error: convQueryErr } = await adminClient
      .from('conversations')
      .select('id, participant_1, participant_2')
      .or(`participant_1.eq.${user.id},participant_2.eq.${user.id}`)

    if (convQueryErr) {
      console.error('Conversation query error:', convQueryErr)
      return NextResponse.json({ error: convQueryErr.message }, { status: 500 })
    }

    const existingConv = existingConvs?.find(
      (c: { participant_1: string; participant_2: string }) =>
        (c.participant_1 === user.id && c.participant_2 === targetUserId) ||
        (c.participant_1 === targetUserId && c.participant_2 === user.id)
    )

    if (existingConv?.id) {
      return NextResponse.json({ conversationId: existingConv.id })
    }

    // Create new conversation
    const { data: newConv, error: insertErr } = await adminClient
      .from('conversations')
      .insert({
        participant_1: user.id,
        participant_2: targetUserId,
        request_id: request_id || null,
      })
      .select()
      .single()

    if (insertErr || !newConv?.id) {
      console.error('Conversation insert error:', insertErr)
      return NextResponse.json(
        { error: insertErr?.message || 'Failed to create conversation' },
        { status: 500 }
      )
    }

    // Send initial system message (non-fatal)
    const systemMessage = 'Чат створено. Можете написати повідомлення.'
    const { error: msgErr } = await adminClient.from('messages').insert({
      conversation_id: newConv.id,
      sender_id: user.id,
      content: systemMessage,
      is_read: false,
    })
    if (msgErr) {
      console.error('Message insert error (non-fatal):', msgErr)
    }

    await adminClient
      .from('conversations')
      .update({
        last_message: systemMessage,
        last_message_at: new Date().toISOString(),
      })
      .eq('id', newConv.id)

    // Don't notify on chat creation — only notify when the user sends the first real message

    return NextResponse.json({ conversationId: newConv.id })
  } catch (error) {
    console.error('Error starting conversation:', error)
    const message = error instanceof Error ? error.message : 'Failed to start conversation'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
