/**
 * Smart provider matching — scores and ranks providers for a given request.
 *
 * Scoring weights (total 100 points):
 *   - Category match:  40 pts
 *   - City match:      25 pts  (10 for service_area, 5 for radius)
 *   - Language match:  20 pts  (10 per language, max 20)
 *   - Rating bonus:    10 pts  (normalized 0–10)
 *   - Fast responder:   5 pts  (response_time_hours < 2)
 */

export interface ProviderForMatching {
  user_id: string
  category_id: number | null
  city: string
  service_areas: string[]
  languages_spoken: string[]
  rating: number
  response_time_hours: number | null
  is_verified: boolean
}

export interface RequestContext {
  category_id: number | null
  city: string
  /** Languages the requesting user wants the provider to speak */
  preferred_languages: string[]
  require_verified: boolean
}

export interface ScoredProvider {
  user_id: string
  score: number
}

/**
 * Score a single provider against a request.
 * Returns a score from 0 to 100.
 */
export function scoreProvider(
  provider: ProviderForMatching,
  ctx: RequestContext,
): number {
  let score = 0

  // 1. Category match (40 pts)
  if (ctx.category_id && provider.category_id === ctx.category_id) {
    score += 40
  }

  // 2. City match (25 pts max)
  const cityLower = ctx.city.toLowerCase()
  const providerCityLower = provider.city.toLowerCase()

  if (providerCityLower === cityLower) {
    score += 25
  } else if (
    providerCityLower.includes(cityLower) ||
    cityLower.includes(providerCityLower)
  ) {
    score += 15
  } else if (
    provider.service_areas.some(
      (area) =>
        area.toLowerCase() === cityLower ||
        area.toLowerCase().includes(cityLower) ||
        cityLower.includes(area.toLowerCase()),
    )
  ) {
    score += 10
  }

  // 3. Language match (20 pts max, 10 per matching language)
  if (ctx.preferred_languages.length > 0 && provider.languages_spoken.length > 0) {
    const matchedLangs = ctx.preferred_languages.filter((lang) =>
      provider.languages_spoken.includes(lang),
    )
    score += Math.min(matchedLangs.length * 10, 20)
  }

  // 4. Rating bonus (up to 10 pts)
  if (provider.rating > 0) {
    // Map 0–5 stars → 0–10 points
    score += Math.round((provider.rating / 5) * 10)
  }

  // 5. Fast responder bonus (5 pts)
  if (
    provider.response_time_hours !== null &&
    provider.response_time_hours < 2
  ) {
    score += 5
  }

  return score
}

/**
 * Rank and filter providers for a request.
 *
 * @param providers - Candidate providers fetched from DB
 * @param ctx       - Request context (category, city, preferred languages, etc.)
 * @param topN      - Maximum number of providers to return
 * @returns Sorted list of (user_id, score) pairs, highest score first
 */
export function rankProviders(
  providers: ProviderForMatching[],
  ctx: RequestContext,
  topN = 15,
): ScoredProvider[] {
  return providers
    .filter((p) => !ctx.require_verified || p.is_verified)
    .map((p) => ({ user_id: p.user_id, score: scoreProvider(p, ctx) }))
    .filter((sp) => sp.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topN)
}
