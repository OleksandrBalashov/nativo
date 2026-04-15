import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'
import { notifyUser } from '@/lib/notifications'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { suggestedCategory, providerId } = await request.json()

    if (!suggestedCategory || !providerId) {
      return NextResponse.json({ error: 'Missing fields' }, { status: 400 })
    }

    // Find all admin users via is_admin field
    const { data: adminUsers } = await adminClient
      .from('users')
      .select('id')
      .eq('is_admin', true)

    if (adminUsers && adminUsers.length > 0) {
      for (const adminUser of adminUsers) {
        await notifyUser({
          userId: adminUser.id,
          type: 'category_suggestion',
          title: 'New category suggestion',
          message: `Provider suggested a new category: "${suggestedCategory}". Provider ID: ${providerId}`,
          link: `/admin/verification`,
        })
      }
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error suggesting category:', error)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
