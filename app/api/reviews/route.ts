import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit'

// POST - Create a review for a provider
export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Apply rate limiting
    const rateLimitResponse = rateLimit(request, RATE_LIMITS.reviews, user.id)
    if (rateLimitResponse) return rateLimitResponse

    const body = await request.json()
    const { provider_id, request_id, rating, comment, tags, images } = body

    if (!provider_id || !rating) {
      return NextResponse.json(
        { error: 'provider_id and rating are required' },
        { status: 400 }
      )
    }

    if (rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: 'Rating must be between 1 and 5' },
        { status: 400 }
      )
    }

    // Prevent self-reviews
    const { data: targetProvider } = await adminClient
      .from('providers')
      .select('user_id')
      .eq('id', provider_id)
      .single()

    if (targetProvider?.user_id === user.id) {
      return NextResponse.json(
        { error: 'You cannot review your own provider profile' },
        { status: 400 }
      )
    }

    // Check if user already reviewed this provider
    if (request_id) {
      const { data: existingReview } = await adminClient
        .from('reviews')
        .select('id')
        .eq('provider_id', provider_id)
        .eq('user_id', user.id)
        .eq('request_id', request_id)
        .single()

      if (existingReview) {
        return NextResponse.json(
          { error: 'You have already reviewed this provider for this request' },
          { status: 400 }
        )
      }
    } else {
      // Without request_id, check for any existing review from this user
      const { data: existingReview } = await adminClient
        .from('reviews')
        .select('id')
        .eq('provider_id', provider_id)
        .eq('user_id', user.id)
        .is('request_id', null)
        .single()

      if (existingReview) {
        return NextResponse.json(
          { error: 'You have already reviewed this provider' },
          { status: 400 }
        )
      }
    }

    // Create review
    const { data: review, error } = await adminClient
      .from('reviews')
      .insert({
        provider_id,
        user_id: user.id,
        request_id: request_id || null,
        rating,
        comment: comment || null,
        tags: tags || [],
        images: images || [],
      })
      .select()
      .single()

    if (error) throw error

    // Rating update is handled by trigger in database

    // Notify provider
    const { data: provider } = await adminClient
      .from('providers')
      .select('user_id, title')
      .eq('id', provider_id)
      .single() as { data: { user_id: string; title: string } | null }

    if (provider) {
      await adminClient.from('notifications').insert({
        user_id: provider.user_id,
        type: 'new_review',
        title: 'Новий відгук!',
        message: `Ви отримали оцінку ${rating}★ від замовника`,
        link: `/providers/${provider_id}`,
      })
    }

    return NextResponse.json(review, { status: 201 })
  } catch (error) {
    console.error('Error creating review:', error)
    return NextResponse.json(
      { error: 'Failed to create review' },
      { status: 500 }
    )
  }
}

// PUT - Edit own review (within 24 hours)
export async function PUT(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { review_id, rating, comment, tags, images } = body

    if (!review_id) {
      return NextResponse.json(
        { error: 'review_id is required' },
        { status: 400 }
      )
    }

    if (rating !== undefined && (rating < 1 || rating > 5)) {
      return NextResponse.json(
        { error: 'Rating must be between 1 and 5' },
        { status: 400 }
      )
    }

    // Get the review
    const { data: review } = await adminClient
      .from('reviews')
      .select('id, user_id, created_at, provider_response')
      .eq('id', review_id)
      .single()

    if (!review) {
      return NextResponse.json({ error: 'Review not found' }, { status: 404 })
    }

    // Check ownership
    if (review.user_id !== user.id) {
      return NextResponse.json(
        { error: 'You can only edit your own reviews' },
        { status: 403 }
      )
    }

    // Check if review has a provider response (can't edit after response)
    if (review.provider_response) {
      return NextResponse.json(
        { error: 'Cannot edit review after provider has responded' },
        { status: 400 }
      )
    }

    // Check 24-hour limit
    const createdAt = new Date(review.created_at)
    const now = new Date()
    const hoursDiff = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60)

    if (hoursDiff > 24) {
      return NextResponse.json(
        { error: 'You can only edit reviews within 24 hours of creation' },
        { status: 400 }
      )
    }

    // Build update object
    const updateData: Record<string, any> = { updated_at: new Date().toISOString() }
    if (rating !== undefined) updateData.rating = rating
    if (comment !== undefined) updateData.comment = comment || null
    if (tags !== undefined) updateData.tags = tags || []
    if (images !== undefined) updateData.images = images || []

    // Update review
    const { data: updatedReview, error } = await adminClient
      .from('reviews')
      .update(updateData)
      .eq('id', review_id)
      .select()
      .single()

    if (error) throw error

    return NextResponse.json(updatedReview)
  } catch (error) {
    console.error('Error updating review:', error)
    return NextResponse.json(
      { error: 'Failed to update review' },
      { status: 500 }
    )
  }
}

// GET - Get reviews for a provider (public endpoint)
export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const { searchParams } = new URL(request.url)
    const providerId = searchParams.get('provider_id')

    if (!providerId) {
      return NextResponse.json(
        { error: 'provider_id is required' },
        { status: 400 }
      )
    }

    // Validate UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (!uuidRegex.test(providerId)) {
      return NextResponse.json(
        { error: 'Invalid provider_id format' },
        { status: 400 }
      )
    }

    // Use regular client with RLS instead of admin client for public read
    const { data: reviews, error } = await supabase
      .from('reviews')
      .select(`
        *,
        user:users!user_id(full_name, avatar_url)
      `)
      .eq('provider_id', providerId)
      .order('created_at', { ascending: false })

    if (error) throw error

    return NextResponse.json(reviews)
  } catch (error) {
    console.error('Error fetching reviews:', error)
    return NextResponse.json(
      { error: 'Failed to fetch reviews' },
      { status: 500 }
    )
  }
}

// PATCH - Provider responds to a review
export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { review_id, response } = body

    if (!review_id || !response) {
      return NextResponse.json(
        { error: 'review_id and response are required' },
        { status: 400 }
      )
    }

    if (response.length > 1000) {
      return NextResponse.json(
        { error: 'Response is too long (max 1000 characters)' },
        { status: 400 }
      )
    }

    // Get the review and check if user owns the provider
    const { data: review } = await adminClient
      .from('reviews')
      .select('provider_id, provider_response')
      .eq('id', review_id)
      .single()

    if (!review) {
      return NextResponse.json({ error: 'Review not found' }, { status: 404 })
    }

    // Check if review already has a response
    if (review.provider_response) {
      return NextResponse.json(
        { error: 'You have already responded to this review' },
        { status: 400 }
      )
    }

    // Verify the user owns the provider
    const { data: provider } = await adminClient
      .from('providers')
      .select('id, user_id')
      .eq('id', review.provider_id)
      .single()

    if (!provider || provider.user_id !== user.id) {
      return NextResponse.json(
        { error: 'You can only respond to reviews on your own profile' },
        { status: 403 }
      )
    }

    // Update the review with provider response
    const { data: updatedReview, error } = await adminClient
      .from('reviews')
      .update({
        provider_response: response,
        provider_response_at: new Date().toISOString(),
      })
      .eq('id', review_id)
      .select()
      .single()

    if (error) throw error

    return NextResponse.json(updatedReview)
  } catch (error) {
    console.error('Error responding to review:', error)
    return NextResponse.json(
      { error: 'Failed to respond to review' },
      { status: 500 }
    )
  }
}
