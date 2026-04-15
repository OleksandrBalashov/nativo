import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'

// POST - Update user's last_seen timestamp (heartbeat)
export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Update last_seen timestamp - silently fail if column doesn't exist
    const { error } = await adminClient
      .from('users')
      .update({ last_seen: new Date().toISOString() })
      .eq('id', user.id)

    // Don't throw on PGRST204 (column not found) - this means migration hasn't been run yet
    if (error && error.code !== 'PGRST204') {
      throw error
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    // Suppress column not found errors in logs
    if (error?.code !== 'PGRST204') {
      console.error('Error updating last_seen:', error)
    }
    return NextResponse.json({ error: 'Failed to update status' }, { status: 500 })
  }
}
