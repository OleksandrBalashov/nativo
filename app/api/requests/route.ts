import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'
import { notifyUser } from '@/lib/notifications'
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit'
import { rankProviders, type ProviderForMatching } from '@/lib/provider-matching'

// POST - Create a new request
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
    const {
      category_id,
      title,
      description,
      city,
      address,
      budget_from,
      budget_to,
      deadline,
      images,
      is_quick,
      is_urgent,
      require_verified,
    } = body

    if (!title || !description || !city) {
      return NextResponse.json(
        { error: 'title, description, and city are required' },
        { status: 400 }
      )
    }

    // Validate budget
    if (budget_from !== undefined && budget_from !== null && budget_from < 0) {
      return NextResponse.json({ error: 'Budget cannot be negative' }, { status: 400 })
    }
    if (budget_to !== undefined && budget_to !== null && budget_to < 0) {
      return NextResponse.json({ error: 'Budget cannot be negative' }, { status: 400 })
    }
    if (budget_from && budget_to && budget_from > budget_to) {
      return NextResponse.json({ error: 'budget_from must be <= budget_to' }, { status: 400 })
    }

    // Build insert object with only base columns first
    const insertData: Record<string, any> = {
      user_id: user.id,
      category_id: category_id || null,
      title,
      description,
      city,
      address: address || null,
      budget_from: budget_from ?? null,
      budget_to: budget_to ?? null,
      deadline: deadline || null,
      images: images || [],
    }

    // Add optional columns that may not exist yet (migrations pending)
    if (is_quick !== undefined) insertData.is_quick = is_quick
    if (is_urgent !== undefined) insertData.is_urgent = is_urgent
    if (require_verified !== undefined) insertData.require_verified = require_verified

    let { data: newRequest, error } = await adminClient
      .from('requests')
      .insert(insertData)
      .select()
      .single()

    // If a column doesn't exist, retry without optional columns
    if (error && error.code === 'PGRST204') {
      console.warn('Some columns missing, retrying with base columns only:', error.message)
      const baseData: Record<string, any> = {
        user_id: user.id,
        category_id: category_id || null,
        title,
        description,
        city,
        address: address || null,
        budget_from: budget_from || null,
        budget_to: budget_to || null,
        deadline: deadline || null,
        images: images || [],
      }
      const retry = await adminClient
        .from('requests')
        .insert(baseData)
        .select()
        .single()
      newRequest = retry.data
      error = retry.error
    }

    if (error) throw error

    // Smart provider matching: notify most relevant providers
    try {
      // Fetch user's preferred language for better matching
      const { data: userData } = await adminClient
        .from('users')
        .select('preferred_language, language')
        .eq('id', user.id)
        .single()

      const userPreferredLangs: string[] = []
      if (userData?.preferred_language) userPreferredLangs.push(userData.preferred_language)
      if (userData?.language && !userPreferredLangs.includes(userData.language)) {
        userPreferredLangs.push(userData.language)
      }

      // Broad candidate fetch: by category OR city (wider net than exact match)
      let candidateQuery = adminClient
        .from('providers')
        .select('user_id, category_id, city, service_areas, languages_spoken, rating, response_time_hours, is_verified')
        .eq('is_active', true)

      if (category_id) {
        candidateQuery = candidateQuery.eq('category_id', category_id)
      } else if (city) {
        candidateQuery = candidateQuery.ilike('city', `%${city}%`)
      }

      const { data: candidateProviders } = await candidateQuery.limit(200)

      if (candidateProviders && candidateProviders.length > 0) {
        const ranked = rankProviders(
          candidateProviders as ProviderForMatching[],
          {
            category_id: category_id || null,
            city,
            preferred_languages: userPreferredLangs,
            require_verified: require_verified || false,
          },
          15, // notify top 15 matches
        )

        const notifications = ranked
          .filter((sp) => sp.user_id !== user.id)
          .map((sp) =>
            notifyUser({
              userId: sp.user_id,
              type: 'new_request',
              title: 'Нова заявка!',
              message: `"${title}" — ${city}`,
              link: `/requests/${newRequest.id}`,
              titleKey: 'notifications.types.newRequest.title',
              messageKey: 'notifications.types.newRequest.message',
              params: { requestTitle: title, city },
            })
          )

        // Run notifications in background
        Promise.all(notifications).catch((err) =>
          console.error('Error sending provider notifications:', err)
        )
      }
    } catch (notifyError) {
      // Don't fail the request creation if notifications fail
      console.error('Error notifying providers:', notifyError)
    }

    return NextResponse.json(newRequest, { status: 201 })
  } catch (error) {
    console.error('Error creating request:', error)
    return NextResponse.json(
      { error: 'Failed to create request' },
      { status: 500 }
    )
  }
}

// GET - List requests with filters
export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()
    const { searchParams } = new URL(request.url)

    const category = searchParams.get('category')
    const city = searchParams.get('city')
    const status = searchParams.get('status') || 'open'
    const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1)
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '10') || 10))
    const offset = (page - 1) * limit

    let query = supabase
      .from('requests')
      .select(`
        *,
        user:users!user_id(full_name, avatar_url),
        category:categories(name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro, slug)
      `, { count: 'exact' })
      .eq('status', status)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (category) {
      const { data: cat } = await adminClient
        .from('categories')
        .select('id')
        .eq('slug', category)
        .single() as { data: { id: number } | null }

      if (cat) {
        query = query.eq('category_id', cat.id)
      }
    }

    if (city) {
      const sanitizedCity = city.replace(/[%_,.()"'\\]/g, '').slice(0, 100)
      if (sanitizedCity.length > 0) {
        query = query.ilike('city', `%${sanitizedCity}%`)
      }
    }

    const { data: requests, error, count } = await query

    if (error) throw error

    return NextResponse.json({
      data: requests,
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit),
      },
    })
  } catch (error) {
    console.error('Error fetching requests:', error)
    return NextResponse.json(
      { error: 'Failed to fetch requests' },
      { status: 500 }
    )
  }
}

// PATCH - Update a request (only before responses)
export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const {
      request_id,
      title,
      description,
      city,
      address,
      budget_from,
      budget_to,
      deadline,
      images,
    } = body

    if (!request_id) {
      return NextResponse.json(
        { error: 'request_id is required' },
        { status: 400 }
      )
    }

    // Get the request and check ownership
    const { data: existingRequest } = await adminClient
      .from('requests')
      .select('id, user_id, status, responses_count')
      .eq('id', request_id)
      .single()

    if (!existingRequest) {
      return NextResponse.json({ error: 'Request not found' }, { status: 404 })
    }

    if (existingRequest.user_id !== user.id) {
      return NextResponse.json(
        { error: 'You can only edit your own requests' },
        { status: 403 }
      )
    }

    // Check if request has responses - can't edit if it has
    if (existingRequest.responses_count > 0) {
      return NextResponse.json(
        { error: 'Cannot edit request after receiving responses' },
        { status: 400 }
      )
    }

    // Check if request status allows editing
    if (existingRequest.status !== 'open') {
      return NextResponse.json(
        { error: 'Can only edit open requests' },
        { status: 400 }
      )
    }

    // Build update object with only provided fields
    const updateData: Record<string, any> = {}
    if (title !== undefined) updateData.title = title
    if (description !== undefined) updateData.description = description
    if (city !== undefined) updateData.city = city
    if (address !== undefined) updateData.address = address || null
    if (budget_from !== undefined) updateData.budget_from = budget_from || null
    if (budget_to !== undefined) updateData.budget_to = budget_to || null
    if (deadline !== undefined) updateData.deadline = deadline || null
    if (images !== undefined) updateData.images = images || []
    updateData.updated_at = new Date().toISOString()

    const { data: updatedRequest, error } = await adminClient
      .from('requests')
      .update(updateData)
      .eq('id', request_id)
      .select()
      .single()

    if (error) throw error

    return NextResponse.json(updatedRequest)
  } catch (error) {
    console.error('Error updating request:', error)
    return NextResponse.json(
      { error: 'Failed to update request' },
      { status: 500 }
    )
  }
}
