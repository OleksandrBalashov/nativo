import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient, createServerClient } from '@/lib/supabase/server'

// POST - Track notification interaction events (open, click, dismiss)
export async function POST(req: NextRequest) {
  try {
    const { notification_id, event_type } = await req.json()

    if (!event_type) {
      return NextResponse.json({ error: 'Missing fields' }, { status: 400 })
    }

    // Verify authenticated user — never trust client-supplied user_id
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const admin = createAdminClient()

    // Update user's last interaction time for smart timing
    await admin
      .from('users')
      .update({ last_active_at: new Date().toISOString() } as never)
      .eq('id', user.id)

    // Log the event if notification_id is provided
    if (notification_id) {
      await admin.from('notifications').update({
        is_read: true,
      } as never).eq('id', notification_id).eq('user_id', user.id)
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Notification track error:', error)
    return NextResponse.json({ error: 'Failed to track' }, { status: 500 })
  }
}
