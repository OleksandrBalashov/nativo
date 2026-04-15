import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'
import { notifyUser } from '@/lib/notifications'
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit'

// POST - Create a new response to a request
export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Apply rate limiting
    const rateLimitResponse = rateLimit(request, RATE_LIMITS.createContent, user.id)
    if (rateLimitResponse) return rateLimitResponse

    const body = await request.json()
    const { request_id, message, price, estimated_time } = body

    if (!request_id || !message) {
      return NextResponse.json(
        { error: 'request_id and message are required' },
        { status: 400 }
      )
    }

    // Validate price if provided
    if (price !== undefined && price !== null) {
      if (typeof price !== 'number' || price < 0) {
        return NextResponse.json(
          { error: 'Price must be a non-negative number' },
          { status: 400 }
        )
      }
      if (price > 1000000) {
        return NextResponse.json(
          { error: 'Price exceeds maximum allowed value' },
          { status: 400 }
        )
      }
    }

    // Check if user is a provider
    const { data: provider } = await adminClient
      .from('providers')
      .select('id, is_verified')
      .eq('user_id', user.id)
      .single() as { data: { id: string; is_verified: boolean } | null }

    if (!provider) {
      return NextResponse.json(
        { error: 'You must be a provider to respond to requests' },
        { status: 403 }
      )
    }

    // Check if request requires verified providers
    const { data: targetRequest } = await adminClient
      .from('requests')
      .select('require_verified, status')
      .eq('id', request_id)
      .single()

    if (targetRequest?.require_verified && !provider.is_verified) {
      return NextResponse.json(
        { error: 'This request requires verified providers only' },
        { status: 403 }
      )
    }

    if (targetRequest && targetRequest.status !== 'open') {
      return NextResponse.json(
        { error: 'This request is no longer accepting responses' },
        { status: 400 }
      )
    }

    // Check response limits for free-tier providers
    const month = new Date().toISOString().slice(0, 7)
    const { data: limits } = await adminClient
      .from('response_limits')
      .select('responses_used, responses_limit')
      .eq('provider_id', provider.id)
      .eq('month', month)
      .single()

    if (limits) {
      if (limits.responses_limit > 0 && limits.responses_used >= limits.responses_limit) {
        return NextResponse.json(
          { error: 'Monthly response limit reached. Upgrade to Pro for unlimited responses.', code: 'LIMIT_REACHED' },
          { status: 429 }
        )
      }
    } else {
      // Create limit record for this month (free tier default: 5)
      const { data: providerSub } = await adminClient
        .from('providers')
        .select('subscription_plan')
        .eq('id', provider.id)
        .single()
      const limit = providerSub?.subscription_plan === 'free' ? 5 : -1
      await adminClient.from('response_limits').insert({
        provider_id: provider.id,
        month,
        responses_used: 0,
        responses_limit: limit,
      })
    }

    // Check if already responded
    const { data: existingResponse } = await adminClient
      .from('responses')
      .select('id')
      .eq('request_id', request_id)
      .eq('provider_id', provider.id)
      .single()

    if (existingResponse) {
      return NextResponse.json(
        { error: 'You have already responded to this request' },
        { status: 400 }
      )
    }

    // Create response
    const { data: response, error } = await adminClient
      .from('responses')
      .insert({
        request_id,
        provider_id: provider.id,
        message,
        price: price || null,
        estimated_time: estimated_time || null,
      })
      .select()
      .single()

    if (error) throw error

    // Increment response usage counter
    await adminClient
      .from('response_limits')
      .update({ responses_used: (limits?.responses_used || 0) + 1 })
      .eq('provider_id', provider.id)
      .eq('month', month)

    // Update responses count on request
    await adminClient.rpc('increment_responses_count', { req_id: request_id })

    // Notify request owner
    const { data: requestData } = await adminClient
      .from('requests')
      .select('id, title, user_id')
      .eq('id', request_id)
      .single()

    if (requestData?.user_id) {
      await notifyUser({
        userId: requestData.user_id,
        type: 'new_response',
        title: 'Новий відгук на вашу заявку',
        message: `На заявку "${requestData.title}" надійшов новий відгук.`,
        link: `/requests/${request_id}`,
        titleKey: 'notifications.types.newResponse.title',
        messageKey: 'notifications.types.newResponse.message',
        params: { requestTitle: requestData.title },
      })
    }

    return NextResponse.json(response, { status: 201 })
  } catch (error) {
    console.error('Error creating response:', error)
    return NextResponse.json(
      { error: 'Failed to create response' },
      { status: 500 }
    )
  }
}

// GET - Get responses for a request
export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()
    const { searchParams } = new URL(request.url)
    const requestId = searchParams.get('request_id')

    if (!requestId) {
      return NextResponse.json(
        { error: 'request_id is required' },
        { status: 400 }
      )
    }

    // Validate UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (!uuidRegex.test(requestId)) {
      return NextResponse.json(
        { error: 'Invalid request_id format' },
        { status: 400 }
      )
    }

    // Auth check - only request owner and responding providers should see responses
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Verify user is the request owner or a responding provider
    const { data: theRequest } = await adminClient
      .from('requests')
      .select('user_id')
      .eq('id', requestId)
      .single() as { data: { user_id: string } | null }

    if (!theRequest) {
      return NextResponse.json({ error: 'Request not found' }, { status: 404 })
    }

    const isRequestOwner = theRequest.user_id === user.id;

    // Check if user is a provider who responded to this request
    let isRespondingProvider = false;
    if (!isRequestOwner) {
      const { data: myResponse } = await adminClient
        .from('responses')
        .select('id')
        .eq('request_id', requestId)
        .eq('provider_id', user.id)
        .limit(1);
      // Also check if user owns a provider that responded
      const { data: myProviders } = await supabase
        .from('providers')
        .select('id')
        .eq('user_id', user.id);
      const myProviderIds = (myProviders || []).map((p: any) => p.id);
      if (myProviderIds.length > 0) {
        const { data: providerResponse } = await adminClient
          .from('responses')
          .select('id')
          .eq('request_id', requestId)
          .in('provider_id', myProviderIds)
          .limit(1);
        isRespondingProvider = (providerResponse && providerResponse.length > 0) || false;
      }
    }

    if (!isRequestOwner && !isRespondingProvider) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { data: responses, error } = await adminClient
      .from('responses')
      .select(`
        *,
        provider:providers(
          id,
          title,
          rating,
          reviews_count,
          is_verified,
          user:users!user_id(full_name, avatar_url)
        )
      `)
      .eq('request_id', requestId)
      .order('created_at', { ascending: false })

    if (error) throw error

    // If responding provider (not owner), only return their own response
    if (!isRequestOwner && isRespondingProvider) {
      const { data: myProviders } = await supabase.from('providers').select('id').eq('user_id', user.id);
      const myProviderIds = (myProviders || []).map((p: any) => p.id);
      const filtered = (responses || []).filter((r: any) => myProviderIds.includes(r.provider_id));
      return NextResponse.json(filtered);
    }

    return NextResponse.json(responses)
  } catch (error) {
    console.error('Error fetching responses:', error)
    return NextResponse.json(
      { error: 'Failed to fetch responses' },
      { status: 500 }
    )
  }
}
