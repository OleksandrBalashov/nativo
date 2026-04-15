import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'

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

    const body = await request.json()
    const { archived } = body

    if (typeof archived !== 'boolean') {
      return NextResponse.json({ error: 'archived (boolean) is required' }, { status: 400 })
    }

    const { data: conv } = await adminClient
      .from('conversations')
      .select('id, participant_1, participant_2')
      .eq('id', params.id)
      .single()

    if (!conv) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
    }

    if (![conv.participant_1, conv.participant_2].includes(user.id)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const archiveField = conv.participant_1 === user.id ? 'archived_by_1' : 'archived_by_2'

    const { error: updateError } = await adminClient
      .from('conversations')
      .update({ [archiveField]: archived })
      .eq('id', params.id)

    if (updateError) throw updateError

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Archive conversation error:', error)
    return NextResponse.json({ error: 'Failed to archive conversation' }, { status: 500 })
  }
}
