import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'

export async function GET(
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
      .select(`
        id,
        participant_1,
        participant_2,
        last_message,
        last_message_at,
        request:requests(id, title),
        user1:users!participant_1(id, full_name, avatar_url),
        user2:users!participant_2(id, full_name, avatar_url)
      `)
      .eq('id', params.id)
      .single()

    if (!conv) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    if (![conv.participant_1, conv.participant_2].includes(user.id)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const conversation = {
      ...conv,
      other_user: conv.participant_1 === user.id ? conv.user2 : conv.user1,
    }

    const { data: messages } = await adminClient
      .from('messages')
      .select('*')
      .eq('conversation_id', params.id)
      .order('created_at', { ascending: true })

    return NextResponse.json({ conversation, messages: messages || [] })
  } catch (error) {
    console.error('Conversation detail error:', error)
    return NextResponse.json({ error: 'Failed to load conversation' }, { status: 500 })
  }
}
