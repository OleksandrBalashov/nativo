import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'

export async function POST(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: conv } = await adminClient
      .from('conversations')
      .select('participant_1, participant_2')
      .eq('id', params.id)
      .single()

    if (!conv) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    if (![conv.participant_1, conv.participant_2].includes(user.id)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    await adminClient
      .from('messages')
      .update({ is_read: true })
      .eq('conversation_id', params.id)
      .neq('sender_id', user.id)
      .eq('is_read', false)

    const updateField = conv.participant_1 === user.id ? 'unread_count_1' : 'unread_count_2'
    await adminClient
      .from('conversations')
      .update({ [updateField]: 0 })
      .eq('id', params.id)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Mark read error:', error)
    return NextResponse.json({ error: 'Failed to mark as read' }, { status: 500 })
  }
}
