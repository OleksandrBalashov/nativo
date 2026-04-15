import { NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'

export async function GET() {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get all conversations for current user and sum up unread counts
    const { data: conversations, error } = await adminClient
      .from('conversations')
      .select('participant_1, participant_2, unread_count_1, unread_count_2')
      .or(`participant_1.eq.${user.id},participant_2.eq.${user.id}`)

    if (error) throw error

    let totalUnread = 0
    conversations?.forEach((conv) => {
      if (conv.participant_1 === user.id) {
        totalUnread += conv.unread_count_1 || 0
      } else {
        totalUnread += conv.unread_count_2 || 0
      }
    })

    return NextResponse.json({ unreadCount: totalUnread })
  } catch (error) {
    console.error('Error getting unread count:', error)
    return NextResponse.json({ error: 'Failed to get unread count' }, { status: 500 })
  }
}
