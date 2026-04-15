import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'
import { COUNTRY_LANGUAGES } from '@/types'

// GET - List providers with filters, pagination, and smart search
export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()
    const { searchParams } = new URL(request.url)

    const category = searchParams.get('category')
    const city = searchParams.get('city')
    const language = searchParams.get('language')
    const country = searchParams.get('country')
    const search = searchParams.get('search')
    const verified = searchParams.get('verified')
    const sortBy = searchParams.get('sort') || 'relevance'
    const lat = searchParams.get('lat')
    const lng = searchParams.get('lng')
    const radius = searchParams.get('radius')
    const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1)
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20') || 20))
    const offset = (page - 1) * limit

    // Get current user's language preferences for multi-tier matching
    let preferredLang: string | null = null
    let userNativeLangs: string[] = []
    let userAdditionalLangs: string[] = []
    let userCountry: string | null = null
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data: userData } = await supabase
          .from('users')
          .select('preferred_service_language, native_languages, additional_languages, country')
          .eq('id', user.id)
          .single() as { data: any }
        userNativeLangs = userData?.native_languages || []
        userAdditionalLangs = userData?.additional_languages || []
        userCountry = userData?.country || null
        preferredLang = userData?.preferred_service_language || userNativeLangs[0] || null
      }
    } catch {
      // Not authenticated or column doesn't exist yet
    }

    // Multi-tier language scoring helper
    const getLanguageTier = (providerLangs: string[]): number => {
      if (!Array.isArray(providerLangs)) return 5
      if (userNativeLangs.length > 0 && userNativeLangs.some(l => providerLangs.includes(l))) return 1
      if (userAdditionalLangs.length > 0 && userAdditionalLangs.some(l => providerLangs.includes(l))) return 2
      if (userCountry) {
        const countryLang = COUNTRY_LANGUAGES[userCountry]
        if (countryLang && providerLangs.includes(countryLang)) return 3
      }
      if (providerLangs.includes('en')) return 4
      return 5
    }

    const hasLangPrefs = userNativeLangs.length > 0 || userAdditionalLangs.length > 0 || userCountry

    // Server-side radius search using DB function
    if (lat && lng && radius) {
      const userLat = parseFloat(lat)
      const userLng = parseFloat(lng)
      const radiusKm = Math.min(200, Math.max(1, parseFloat(radius) || 25))

      if (isNaN(userLat) || isNaN(userLng) || userLat < -90 || userLat > 90 || userLng < -180 || userLng > 180) {
        return NextResponse.json({ error: 'Invalid coordinates' }, { status: 400 })
      }

      const { data: nearbyProviders, error: rpcError } = await (supabase as any)
        .rpc('providers_within_radius', {
          user_lat: userLat,
          user_lon: userLng,
          radius_km: radiusKm,
        })

      if (rpcError) throw rpcError

      // Enrich with user and category data
      let enrichedProviders = nearbyProviders || []

      if (enrichedProviders.length > 0) {
        const providerIds = enrichedProviders.map((p: any) => p.id)

        const { data: fullProviders } = await supabase
          .from('providers')
          .select(`
            *,
            users!providers_user_id_fkey(full_name, avatar_url),
            categories(slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro)
          `)
          .in('id', providerIds)
          .eq('is_active', true)

        if (fullProviders) {
          // Merge distance from RPC into full provider data
          const distanceMap = new Map(
            enrichedProviders.map((p: any) => [p.id, p.distance_km])
          )
          enrichedProviders = fullProviders
            .map((p: any) => ({ ...p, distance_km: distanceMap.get(p.id) }))
            .sort((a: any, b: any) => (a.distance_km || 0) - (b.distance_km || 0))
        }
      }

      // Apply additional filters
      if (category) {
        const { data: cat } = await adminClient
          .from('categories')
          .select('id')
          .eq('slug', category)
          .single() as { data: { id: number } | null }
        if (cat) {
          enrichedProviders = enrichedProviders.filter((p: any) => p.category_id === cat.id)
        }
      }

      if (verified === 'true') {
        enrichedProviders = enrichedProviders.filter((p: any) => p.is_verified)
      }

      if (language) {
        enrichedProviders = enrichedProviders.filter((p: any) =>
          Array.isArray(p.languages_spoken) && p.languages_spoken.includes(language)
        )
      }

      if (country) {
        enrichedProviders = enrichedProviders.filter((p: any) => p.country === country)
      }

      if (search) {
        const searchLower = search.toLowerCase().replace(/[%_,.()"'\\]/g, '')
        if (searchLower.length > 0) {
          enrichedProviders = enrichedProviders.filter((p: any) =>
            (p.title || '').toLowerCase().includes(searchLower) ||
            (p.description || '').toLowerCase().includes(searchLower) ||
            (Array.isArray(p.skills) && p.skills.some((s: string) => s.toLowerCase().includes(searchLower)))
          )
        }
      }

      // Apply multi-tier language matching
      if (hasLangPrefs) {
        enrichedProviders = enrichedProviders.map((p: any) => ({
          ...p,
          language_tier: getLanguageTier(p.languages_spoken),
          language_match: getLanguageTier(p.languages_spoken) <= 2,
        }))
      } else if (preferredLang) {
        enrichedProviders = enrichedProviders.map((p: any) => ({
          ...p,
          language_match: Array.isArray(p.languages_spoken) && p.languages_spoken.includes(preferredLang),
        }))
      }

      const total = enrichedProviders.length
      const paginatedProviders = enrichedProviders.slice(offset, offset + limit)

      return NextResponse.json({
        data: paginatedProviders,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      })
    }

    // Smart search mode: use RPC for relevance scoring when search query is provided
    if (search && search.trim().length > 0) {
      // Resolve category slug to ID if needed
      let categoryId: number | null = null
      if (category) {
        const { data: cat } = await adminClient
          .from('categories')
          .select('id')
          .eq('slug', category)
          .single() as { data: { id: number } | null }
        categoryId = cat?.id || null
      }

      const countryLang = userCountry ? COUNTRY_LANGUAGES[userCountry] || null : null

      const { data: smartResults, error: smartError } = await (supabase as any)
        .rpc('search_providers_smart', {
          search_query: search.trim(),
          filter_category_id: categoryId,
          filter_city: city || null,
          filter_country: country || null,
          filter_language: language || null,
          filter_verified: verified === 'true' ? true : null,
          preferred_lang: preferredLang,
          native_langs: userNativeLangs,
          additional_langs: userAdditionalLangs,
          country_lang: countryLang,
          sort_by: sortBy,
          page_num: page,
          page_size: limit,
        })

      if (smartError) {
        // Fallback to standard query if smart search fails
        console.error('Smart search failed, falling back to standard:', smartError)
      } else if (smartResults && smartResults.length > 0) {
        const providerIds = smartResults.map((r: any) => r.provider_id)
        const total = smartResults[0]?.total_count || 0

        // Fetch full provider data
        const { data: fullProviders } = await supabase
          .from('providers')
          .select(`
            *,
            users!providers_user_id_fkey(full_name, avatar_url),
            categories(slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro)
          `)
          .in('id', providerIds)
          .eq('is_active', true)

        if (fullProviders) {
          // Preserve smart search ordering and merge scores
          const scoreMap = new Map(
            smartResults.map((r: any) => [r.provider_id, { score: r.relevance_score, language_match: r.language_match }])
          )
          const orderedProviders = providerIds
            .map((id: string) => {
              const provider = (fullProviders as any[]).find((p: any) => p.id === id)
              if (!provider) return null
              const meta = (scoreMap.get(id) || { score: 0, language_match: false }) as { score: number; language_match: boolean }
              return { ...provider, relevance_score: meta.score, language_match: meta.language_match }
            })
            .filter(Boolean)

          return NextResponse.json({
            data: orderedProviders,
            pagination: {
              page,
              limit,
              total: Number(total),
              totalPages: Math.ceil(Number(total) / limit),
            },
          })
        }

        // If enrichment failed, return empty with pagination
        return NextResponse.json({
          data: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
        })
      }
    }

    // Standard query (no radius, no search or fallback)
    let query = supabase
      .from('providers')
      .select(`
        *,
        users!providers_user_id_fkey(full_name, avatar_url),
        categories(slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro)
      `, { count: 'exact' })
      .eq('is_active', true)

    // Apply sort order
    switch (sortBy) {
      case 'newest':
        query = query.order('created_at', { ascending: false })
        break
      case 'price_asc':
        query = query.order('price_from', { ascending: true, nullsFirst: false })
        break
      case 'price_desc':
        query = query.order('price_from', { ascending: false, nullsFirst: false })
        break
      case 'recently_active':
        // Fallback to updated_at since last_activity_at may not exist yet
        query = query.order('updated_at', { ascending: false, nullsFirst: false })
        break
      case 'reviews':
        query = query.order('reviews_count', { ascending: false })
        break
      default: // 'rating' or 'relevance' without search
        query = query.order('rating', { ascending: false })
    }

    query = query.range(offset, offset + limit - 1)

    // Filter by category slug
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

    // Filter by city
    if (city) {
      query = query.eq('city', city)
    }

    // Filter by verified status
    if (verified === 'true') {
      query = query.eq('is_verified', true)
    }

    const { data: providers, error, count } = await query

    if (error) {
      // Handle out-of-range pagination gracefully — return empty page
      return NextResponse.json({
        data: [],
        pagination: { page, limit, total: count || 0, totalPages: Math.ceil((count || 0) / limit) },
      })
    }

    // Post-query filters for columns that may not exist yet (language, country)
    let results: any[] = providers || []

    if (language && results.length > 0) {
      results = results.filter((p: any) =>
        Array.isArray(p.languages_spoken) && p.languages_spoken.includes(language)
      )
    }

    if (country && results.length > 0) {
      results = results.filter((p: any) => p.country === country)
    }

    // Multi-tier language sort: native > additional > country language > english > rest
    if (hasLangPrefs && results.length > 0) {
      results = results
        .map((p: any) => ({
          ...p,
          language_tier: getLanguageTier(p.languages_spoken),
          language_match: getLanguageTier(p.languages_spoken) <= 2,
        }))
        .sort((a: any, b: any) => {
          if (a.language_tier !== b.language_tier) return a.language_tier - b.language_tier
          return 0 // preserve original order within same tier
        })
    } else if (preferredLang && results.length > 0) {
      // Fallback: old two-tier sort for users without new language data
      results = results
        .map((p: any) => ({
          ...p,
          language_match: Array.isArray(p.languages_spoken) && p.languages_spoken.includes(preferredLang),
        }))
        .sort((a: any, b: any) => {
          if (a.language_match && !b.language_match) return -1;
          if (!a.language_match && b.language_match) return 1;
          return 0;
        });
    }

    // If post-query filters were applied, adjust pagination
    const filteredTotal = (language || country) ? results.length : (count || 0)

    return NextResponse.json({
      data: results,
      pagination: {
        page,
        limit,
        total: filteredTotal,
        totalPages: Math.ceil(filteredTotal / limit),
      },
    })
  } catch (error) {
    console.error('Error fetching providers:', error)
    return NextResponse.json(
      { error: 'Failed to fetch providers' },
      { status: 500 }
    )
  }
}
