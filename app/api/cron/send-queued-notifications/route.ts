import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { notifyUser } from '@/lib/notifications'

export const runtime = 'nodejs'
export const maxDuration = 60

// GET - Process queued notifications (called by Vercel cron every 15 min)
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const admin = createAdminClient()

  try {
    // Fetch queued notifications that are due
    const { data: queued } = await admin
      .from('queued_notifications')
      .select('*')
      .lte('scheduled_for', new Date().toISOString())
      .eq('sent', false)
      .limit(50)

    if (!queued || queued.length === 0) {
      return NextResponse.json({ message: 'No queued notifications', sent: 0 })
    }

    let sent = 0

    for (const n of queued) {
      try {
        await notifyUser({
          userId: n.user_id,
          type: n.type,
          title: n.title,
          message: n.message,
          link: n.link,
          titleKey: n.title_key,
          messageKey: n.message_key,
          params: n.params,
        })

        await admin
          .from('queued_notifications')
          .update({ sent: true } as never)
          .eq('id', n.id)

        sent++
      } catch (err) {
        console.error(`Failed to send queued notification ${n.id}:`, err)
      }
    }

    return NextResponse.json({ sent, total: queued.length })
  } catch (error) {
    console.error('Queued notifications error:', error)
    return NextResponse.json({ error: 'Failed to process queue' }, { status: 500 })
  }
}
