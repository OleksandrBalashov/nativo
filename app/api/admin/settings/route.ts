import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    // Verify the caller is an authenticated admin
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: profile } = await (supabase as any)
      .from('users')
      .select('is_admin')
      .eq('id', user.id)
      .single()

    if (!profile?.is_admin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { settings } = await req.json()
    if (!settings || typeof settings !== 'object') {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 })
    }

    // Use admin client to bypass RLS — settings table may restrict writes via policy
    const admin = createAdminClient()
    for (const [key, value] of Object.entries(settings)) {
      const { error } = await admin
        .from('settings')
        .upsert({ key, value: String(value) }, { onConflict: 'key' })

      if (error) {
        console.error(`[admin/settings] Failed to save key "${key}":`, error.message)
        return NextResponse.json(
          { error: `Failed to save setting: ${key}` },
          { status: 500 }
        )
      }
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('[admin/settings] Error:', error?.message || error)
    return NextResponse.json({ error: error?.message || 'Internal error' }, { status: 500 })
  }
}
