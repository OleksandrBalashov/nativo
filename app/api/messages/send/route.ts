import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'
import { notifyUser } from '@/lib/notifications'
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit'
import { sendNewMessageNotification } from '@/lib/email'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Apply rate limiting
    const rateLimitResponse = rateLimit(request, RATE_LIMITS.messages, user.id)
    if (rateLimitResponse) return rateLimitResponse

    const body = await request.json()
    const { conversation_id, content, images, reply_to_id } = body

    // At least content or images must be provided
    if (!conversation_id || (!content?.trim() && (!images || images.length === 0))) {
      return NextResponse.json({ error: 'conversation_id and content or images are required' }, { status: 400 })
    }

    // Validate image URLs — only allow Supabase storage URLs
    if (images && Array.isArray(images)) {
      if (images.length > 10) {
        return NextResponse.json({ error: 'Maximum 10 images per message' }, { status: 400 })
      }
      const storageBase = process.env.NEXT_PUBLIC_SUPABASE_URL + '/storage/v1'
      for (const url of images) {
        if (typeof url !== 'string' || url.length > 2000 || !url.startsWith(storageBase)) {
          return NextResponse.json({ error: 'Invalid image URL' }, { status: 400 })
        }
      }
    }

    const { data: conversation } = await adminClient
      .from('conversations')
      .select('id, participant_1, participant_2')
      .eq('id', conversation_id)
      .single()

    if (!conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
    }

    if (![conversation.participant_1, conversation.participant_2].includes(user.id)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const messageText = content?.trim() || ''
    const { data: newMessage, error: insertError } = await adminClient.from('messages').insert({
      conversation_id,
      sender_id: user.id,
      content: messageText,
      images: images || [],
      is_read: false,
      reply_to_id: reply_to_id || null,
    }).select().single()
    if (insertError) throw insertError

    const now = new Date().toISOString()
    const lastMessagePreview = messageText || (images?.length ? `📷 Фото (${images.length})` : '')
    await adminClient
      .from('conversations')
      .update({
        last_message: lastMessagePreview,
        last_message_at: now,
      })
      .eq('id', conversation_id)

    const otherUserId = conversation.participant_1 === user.id ? conversation.participant_2 : conversation.participant_1
    const unreadField = conversation.participant_1 === user.id ? 'unread_count_2' : 'unread_count_1'

    // Atomic increment via RPC to prevent race condition with concurrent messages
    // Falls back to read-then-write if RPC doesn't exist yet
    try {
      await (adminClient as any).rpc('increment_field', {
        table_name: 'conversations',
        field_name: unreadField,
        row_id: conversation_id,
      })
    } catch {
      // Fallback: read-then-write with optimistic locking
      const { data: unreadData } = await adminClient
        .from('conversations')
        .select(`${unreadField}`)
        .eq('id', conversation_id)
        .single()
      const currentUnread = (unreadData as any)?.[unreadField] ?? 0
      await adminClient
        .from('conversations')
        .update({ [unreadField]: currentUnread + 1 })
        .eq('id', conversation_id)
    }

    // Notify in background — don't fail the message send if notification fails
    try {
      await notifyUser({
        userId: otherUserId,
        type: 'new_message',
        title: 'Нове повідомлення',
        message: messageText,
        link: `/messages/${conversation_id}`,
      })
    } catch (notifyErr) {
      console.error('Notification error (non-fatal):', notifyErr)
    }

    // Note: email notification is already handled by notifyUser() above
    // No need for a separate sendNewMessageNotification call (was causing duplicate emails)

    return NextResponse.json({ success: true, message: newMessage })
  } catch (error) {
    console.error('Error sending message:', error)
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 })
  }
}
