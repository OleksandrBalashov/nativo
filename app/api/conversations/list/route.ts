import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const showArchived = request.nextUrl.searchParams.get('archived') === 'true'

    const { data } = await adminClient
      .from('conversations')
      .select(`
        id,
        participant_1,
        participant_2,
        last_message,
        last_message_at,
        unread_count_1,
        unread_count_2,
        archived_by_1,
        archived_by_2,
        created_at,
        request:requests(id, title),
        user1:users!participant_1(id, full_name, avatar_url),
        user2:users!participant_2(id, full_name, avatar_url)
      `)
      .or(`participant_1.eq.${user.id},participant_2.eq.${user.id}`)
      .order('last_message_at', { ascending: false, nullsFirst: false })

    const conversations = (data || [])
      .filter((conv: any) => {
        const isArchived = conv.participant_1 === user.id ? conv.archived_by_1 : conv.archived_by_2
        return showArchived ? isArchived : !isArchived
      })
      .map((conv: any) => ({
        ...conv,
        other_user: conv.participant_1 === user.id ? conv.user2 : conv.user1,
        unread_count: conv.participant_1 === user.id ? conv.unread_count_1 : conv.unread_count_2,
      }))

    return NextResponse.json({ conversations })
  } catch (error) {
    console.error('List conversations error:', error)
    return NextResponse.json({ error: 'Failed to load conversations' }, { status: 500 })
  }
}
