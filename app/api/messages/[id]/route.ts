import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit'

export async function PATCH(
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

    // Apply rate limiting
    const rateLimitResponse = rateLimit(request, RATE_LIMITS.messages, user.id)
    if (rateLimitResponse) return rateLimitResponse

    const messageId = params.id
    const body = await request.json()
    const { content } = body

    if (!content?.trim()) {
      return NextResponse.json({ error: 'content is required' }, { status: 400 })
    }

    // Check if message exists and user is the sender
    const { data: message } = await adminClient
      .from('messages')
      .select('id, sender_id, conversation_id, content')
      .eq('id', messageId)
      .single()

    if (!message) {
      return NextResponse.json({ error: 'Message not found' }, { status: 404 })
    }

    if (message.sender_id !== user.id) {
      return NextResponse.json({ error: 'Forbidden: You can only edit your own messages' }, { status: 403 })
    }

    // Update the message
    const { data: updatedMessage, error: updateError } = await adminClient
      .from('messages')
      .update({
        content: content.trim(),
        edited_at: new Date().toISOString(),
      })
      .eq('id', messageId)
      .select()
      .single()

    if (updateError) throw updateError

    return NextResponse.json({ success: true, message: updatedMessage })
  } catch (error) {
    console.error('Error editing message:', error)
    return NextResponse.json({ error: 'Failed to edit message' }, { status: 500 })
  }
}

export async function DELETE(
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

    // Apply rate limiting
    const rateLimitResponse = rateLimit(request, RATE_LIMITS.messages, user.id)
    if (rateLimitResponse) return rateLimitResponse

    const messageId = params.id

    // Check if message exists and user is the sender
    const { data: message } = await adminClient
      .from('messages')
      .select('id, sender_id, conversation_id')
      .eq('id', messageId)
      .single()

    if (!message) {
      return NextResponse.json({ error: 'Message not found' }, { status: 404 })
    }

    if (message.sender_id !== user.id) {
      return NextResponse.json({ error: 'Forbidden: You can only delete your own messages' }, { status: 403 })
    }

    // Delete the message
    const { error: deleteError } = await adminClient
      .from('messages')
      .delete()
      .eq('id', messageId)

    if (deleteError) throw deleteError

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting message:', error)
    return NextResponse.json({ error: 'Failed to delete message' }, { status: 500 })
  }
}
