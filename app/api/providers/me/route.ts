import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'
import { translateToAllLanguages } from '@/lib/translate'

// GET - Get current user's provider profile
export async function GET() {
  try {
    const supabase = await createServerClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: provider, error } = await supabase
      .from('providers')
      .select(`
        *,
        category:categories(id, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro, slug)
      `)
      .eq('user_id', user.id)
      .single()

    if (error && error.code !== 'PGRST116') {
      throw error
    }

    return NextResponse.json({ provider: provider || null })
  } catch (error) {
    console.error('Error fetching provider profile:', error)
    return NextResponse.json(
      { error: 'Failed to fetch provider profile' },
      { status: 500 }
    )
  }
}

// DELETE - Delete current user's provider profile
export async function DELETE() {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get the provider ID
    const { data: provider } = await supabase
      .from('providers')
      .select('id')
      .eq('user_id', user.id)
      .single() as { data: { id: string } | null }

    if (!provider) {
      return NextResponse.json({ error: 'Provider profile not found' }, { status: 404 })
    }

    const providerId = provider.id

    // Delete all provider-dependent data in correct order
    await adminClient.from('response_limits').delete().eq('provider_id', providerId)
    await adminClient.from('promoted_listings').delete().eq('provider_id', providerId)
    await adminClient.from('google_reviews').delete().eq('provider_id', providerId)

    const { data: providerReviews } = await adminClient
      .from('reviews').select('id').eq('provider_id', providerId)
    const reviewIds = (providerReviews || []).map((r: any) => r.id)
    if (reviewIds.length > 0) {
      await adminClient.from('reports').delete().in('review_id', reviewIds)
    }
    await adminClient.from('reviews').delete().eq('provider_id', providerId)
    await adminClient.from('favorites').delete().eq('provider_id', providerId)
    await adminClient.from('bookings').delete().eq('provider_id', providerId)

    const { data: escrows } = await adminClient
      .from('escrow_transactions').select('id').eq('provider_id', providerId)
    const escrowIds = (escrows || []).map((e: any) => e.id)
    if (escrowIds.length > 0) {
      await adminClient.from('disputes').delete().in('escrow_id', escrowIds)
      await adminClient.from('escrow_transactions').delete().in('id', escrowIds)
    }

    await adminClient.from('responses').delete().eq('provider_id', providerId)
    await adminClient.from('referrals').delete().eq('provider_id', providerId)

    // Delete the provider profile itself
    const { error } = await adminClient.from('providers').delete().eq('id', providerId)
    if (error) throw error

    // Clear is_provider flag on user
    await adminClient.from('users').update({ is_provider: false }).eq('id', user.id)

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Error deleting provider profile:', error)
    return NextResponse.json(
      { error: error?.message || 'Failed to delete provider profile' },
      { status: 500 }
    )
  }
}

// PUT - Update provider profile
export async function PUT(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const {
      title,
      description,
      category_id,
      city,
      country,
      languages_spoken,
      native_languages,
      service_areas,
      service_radius,
      suggested_category,
      price_from,
      price_to,
      price_unit,
      has_gewerbe,
      has_transport,
      can_invoice,
      portfolio_urls,
      skills,
      about_me,
      video_url,
      certificates,
      faq,
    } = body

    if (!title || !city) {
      return NextResponse.json(
        { error: 'title and city are required' },
        { status: 400 }
      )
    }

    // Validate video_url: only allow YouTube and Vimeo links
    if (video_url && typeof video_url === 'string' && video_url.trim()) {
      const allowedVideoPatterns = [
        /^https?:\/\/(www\.|m\.)?youtube\.com\//,
        /^https?:\/\/youtu\.be\//,
        /^https?:\/\/(www\.|player\.)?vimeo\.com\//,
      ];
      if (!allowedVideoPatterns.some(pattern => pattern.test(video_url))) {
        return NextResponse.json(
          { error: 'Video URL must be a YouTube or Vimeo link' },
          { status: 400 }
        )
      }
    }

    // Check if provider profile exists
    const { data: existingProvider } = await supabase
      .from('providers')
      .select('id')
      .eq('user_id', user.id)
      .single() as { data: { id: string } | null }

    // Auto-translate description / about_me to all supported languages
    const textToTranslate = about_me || description || null;
    let description_translations: Record<string, string> = {};
    if (textToTranslate) {
      description_translations = await translateToAllLanguages(textToTranslate);
    }

    const providerData = {
      user_id: user.id,
      title,
      description: description || null,
      category_id: category_id || null,
      city,
      country: country || 'DE',
      languages_spoken: languages_spoken || ['uk', 'ru'],
      native_languages: native_languages || [],
      service_areas: service_areas || [city],
      service_radius: service_radius || 25,
      suggested_category: suggested_category || null,
      price_from: price_from ?? null,
      price_to: price_to ?? null,
      price_unit: price_unit || 'hour',
      has_gewerbe: has_gewerbe || false,
      has_transport: has_transport || false,
      can_invoice: can_invoice || false,
      portfolio_urls: portfolio_urls || [],
      skills: skills || [],
      about_me: about_me || null,
      video_url: video_url || null,
      certificates: certificates || [],
      faq: faq || [],
      description_translations,
    }

    let provider
    if (existingProvider) {
      // Update existing profile
      const { data, error } = await adminClient
        .from('providers')
        .update(providerData)
        .eq('id', existingProvider.id)
        .select()
        .single()

      if (error) throw error
      provider = data
    } else {
      // Create new profile
      const { data, error } = await adminClient
        .from('providers')
        .insert(providerData)
        .select()
        .single()

      if (error) throw error
      provider = data

      // Update user's is_provider flag
      await adminClient
        .from('users')
        .update({ is_provider: true })
        .eq('id', user.id)
    }

    return NextResponse.json({ provider })
  } catch (error: any) {
    console.error('Error updating provider profile:', error)
    const message = error?.message || error?.details || 'Failed to update provider profile'
    return NextResponse.json(
      { error: message },
      { status: 500 }
    )
  }
}
