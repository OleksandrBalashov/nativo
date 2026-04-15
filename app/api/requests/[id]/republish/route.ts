import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'
import { notifyUser } from '@/lib/notifications'

// POST - Republish a cancelled or completed request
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

    // Get the request
    const { data: existingRequest, error: fetchError } = await adminClient
      .from('requests')
      .select('id, user_id, status, title, description, city, category_id')
      .eq('id', params.id)
      .single()

    if (fetchError || !existingRequest) {
      return NextResponse.json({ error: 'Request not found' }, { status: 404 })
    }

    // Check ownership
    if (existingRequest.user_id !== user.id) {
      return NextResponse.json(
        { error: 'You can only republish your own requests' },
        { status: 403 }
      )
    }

    // Check if status allows republishing (only cancelled or completed)
    if (!['cancelled', 'completed'].includes(existingRequest.status)) {
      return NextResponse.json(
        { error: 'Only cancelled or completed requests can be republished' },
        { status: 400 }
      )
    }

    // Republish the request: set status to 'open' and reset responses_count
    const { data: updatedRequest, error: updateError } = await adminClient
      .from('requests')
      .update({
        status: 'open',
        responses_count: 0,
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.id)
      .select()
      .single()

    if (updateError) throw updateError

    // Clear old responses (optional - they can be kept for history)
    await adminClient
      .from('responses')
      .delete()
      .eq('request_id', params.id)

    // Notify relevant providers about republished request
    try {
      let providerQuery = adminClient
        .from('providers')
        .select('user_id')
        .eq('is_active', true)

      if (existingRequest.category_id) {
        providerQuery = providerQuery.eq('category_id', existingRequest.category_id)
      }

      if (existingRequest.city) {
        providerQuery = providerQuery.or(
          `city.eq.${existingRequest.city},service_areas.cs.{${existingRequest.city}}`
        )
      }

      const { data: relevantProviders } = await providerQuery.limit(50)

      if (relevantProviders && relevantProviders.length > 0) {
        const notifications = relevantProviders
          .filter((p: { user_id: string }) => p.user_id !== user.id)
          .map((p: { user_id: string }) =>
            notifyUser({
              userId: p.user_id,
              type: 'new_request',
              title: 'Заявка знову відкрита!',
              message: `"${existingRequest.title}" — ${existingRequest.city}`,
              link: `/requests/${params.id}`,
            })
          )

        Promise.all(notifications).catch((err) =>
          console.error('Error sending provider notifications:', err)
        )
      }
    } catch (notifyError) {
      console.error('Error notifying providers:', notifyError)
    }

    return NextResponse.json({
      success: true,
      request: updatedRequest,
    })
  } catch (error) {
    console.error('Error republishing request:', error)
    return NextResponse.json(
      { error: 'Failed to republish request' },
      { status: 500 }
    )
  }
}
