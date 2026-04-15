import {
  scoreProvider,
  rankProviders,
  type ProviderForMatching,
  type RequestContext,
} from '@/lib/provider-matching';

// ------------------------------------------------------------------
// Fixtures
// ------------------------------------------------------------------
function makeProvider(overrides: Partial<ProviderForMatching> = {}): ProviderForMatching {
  return {
    user_id: 'provider-1',
    category_id: 10,
    city: 'Berlin',
    service_areas: ['Berlin', 'Potsdam'],
    languages_spoken: ['uk', 'ru'],
    rating: 4.5,
    response_time_hours: 1,
    is_verified: false,
    ...overrides,
  };
}

function makeCtx(overrides: Partial<RequestContext> = {}): RequestContext {
  return {
    category_id: 10,
    city: 'Berlin',
    preferred_languages: ['uk'],
    require_verified: false,
    ...overrides,
  };
}

// ------------------------------------------------------------------
// scoreProvider tests
// ------------------------------------------------------------------
describe('scoreProvider', () => {
  describe('category matching (40 pts)', () => {
    it('adds 40 pts for exact category match', () => {
      const score = scoreProvider(makeProvider({ category_id: 10 }), makeCtx({ category_id: 10 }));
      expect(score).toBeGreaterThanOrEqual(40);
    });

    it('adds 0 pts when category does not match and nothing else matches', () => {
      const score = scoreProvider(
        makeProvider({ category_id: 99, city: 'Munich', service_areas: [], languages_spoken: [], rating: 0, response_time_hours: null }),
        makeCtx({ category_id: 10, city: 'Berlin', preferred_languages: [] }),
      );
      expect(score).toBe(0);
    });

    it('adds 0 category pts when request has no category', () => {
      // Full provider, but ctx has no category_id
      const provider = makeProvider({ category_id: 10, city: 'X', service_areas: [], languages_spoken: [], rating: 0, response_time_hours: null });
      const ctx = makeCtx({ category_id: null, city: 'X', preferred_languages: [] });
      const scoreNoCategory = scoreProvider(provider, ctx);
      // Same provider WITH matching category
      const ctxWithCategory = makeCtx({ category_id: 10, city: 'X', preferred_languages: [] });
      const scoreWithCategory = scoreProvider(provider, ctxWithCategory);
      // With category should be 40 pts more
      expect(scoreWithCategory - scoreNoCategory).toBe(40);
    });
  });

  describe('city matching (25/15/10 pts)', () => {
    it('adds 25 pts for exact city match', () => {
      const score = scoreProvider(
        makeProvider({ city: 'Berlin', service_areas: [], languages_spoken: [], rating: 0, response_time_hours: null }),
        makeCtx({ city: 'Berlin', preferred_languages: [], category_id: null }),
      );
      expect(score).toBe(25);
    });

    it('adds 15 pts when provider city includes request city', () => {
      const score = scoreProvider(
        makeProvider({ city: 'Berlin Mitte', service_areas: [], languages_spoken: [], rating: 0, response_time_hours: null }),
        makeCtx({ city: 'Berlin', preferred_languages: [], category_id: null }),
      );
      expect(score).toBe(15);
    });

    it('adds 15 pts when request city includes provider city', () => {
      const score = scoreProvider(
        makeProvider({ city: 'Berlin', service_areas: [], languages_spoken: [], rating: 0, response_time_hours: null }),
        makeCtx({ city: 'Greater Berlin', preferred_languages: [], category_id: null }),
      );
      expect(score).toBe(15);
    });

    it('adds 10 pts when city is in service_areas', () => {
      const score = scoreProvider(
        makeProvider({ city: 'Hamburg', service_areas: ['Berlin', 'Potsdam'], languages_spoken: [], rating: 0, response_time_hours: null }),
        makeCtx({ city: 'Berlin', preferred_languages: [], category_id: null }),
      );
      expect(score).toBe(10);
    });

    it('adds 0 pts when city does not match in any way', () => {
      const score = scoreProvider(
        makeProvider({ city: 'Munich', service_areas: ['Frankfurt'], languages_spoken: [], rating: 0, response_time_hours: null }),
        makeCtx({ city: 'Berlin', preferred_languages: [], category_id: null }),
      );
      expect(score).toBe(0);
    });

    it('is case-insensitive', () => {
      const score = scoreProvider(
        makeProvider({ city: 'berlin', service_areas: [], languages_spoken: [], rating: 0, response_time_hours: null }),
        makeCtx({ city: 'Berlin', preferred_languages: [], category_id: null }),
      );
      expect(score).toBe(25);
    });
  });

  describe('language matching (10 pts per match, max 20)', () => {
    it('adds 10 pts for one matching language', () => {
      const score = scoreProvider(
        makeProvider({ city: 'X', service_areas: [], languages_spoken: ['uk'], rating: 0, response_time_hours: null }),
        makeCtx({ city: 'X', preferred_languages: ['uk'], category_id: null }),
      );
      expect(score).toBe(25 + 10); // city exact + language
    });

    it('adds 20 pts for two matching languages (cap at 20)', () => {
      const score = scoreProvider(
        makeProvider({ city: 'X', service_areas: [], languages_spoken: ['uk', 'ru', 'de'], rating: 0, response_time_hours: null }),
        makeCtx({ city: 'X', preferred_languages: ['uk', 'ru', 'de'], category_id: null }),
      );
      expect(score).toBe(25 + 20); // max 20 language pts
    });

    it('adds 0 pts when no languages overlap', () => {
      const score = scoreProvider(
        makeProvider({ city: 'X', service_areas: [], languages_spoken: ['de'], rating: 0, response_time_hours: null }),
        makeCtx({ city: 'X', preferred_languages: ['uk'], category_id: null }),
      );
      expect(score).toBe(25);
    });

    it('adds 0 pts when request has no preferred languages', () => {
      const score = scoreProvider(
        makeProvider({ city: 'X', service_areas: [], languages_spoken: ['uk'], rating: 0, response_time_hours: null }),
        makeCtx({ city: 'X', preferred_languages: [], category_id: null }),
      );
      expect(score).toBe(25);
    });
  });

  describe('rating bonus (up to 10 pts)', () => {
    it('adds proportional rating bonus', () => {
      const score5star = scoreProvider(
        makeProvider({ city: 'X', service_areas: [], languages_spoken: [], rating: 5, response_time_hours: null }),
        makeCtx({ city: 'X', preferred_languages: [], category_id: null }),
      );
      const score25star = scoreProvider(
        makeProvider({ city: 'X', service_areas: [], languages_spoken: [], rating: 2.5, response_time_hours: null }),
        makeCtx({ city: 'X', preferred_languages: [], category_id: null }),
      );
      expect(score5star).toBeGreaterThan(score25star);
      // 5-star = 10 rating pts, 2.5-star ≈ 5 pts
      expect(score5star - score25star).toBeCloseTo(5, 0);
    });

    it('adds 0 pts for 0 rating', () => {
      const score = scoreProvider(
        makeProvider({ city: 'X', service_areas: [], languages_spoken: [], rating: 0, response_time_hours: null }),
        makeCtx({ city: 'X', preferred_languages: [], category_id: null }),
      );
      expect(score).toBe(25);
    });
  });

  describe('fast responder bonus (5 pts)', () => {
    it('adds 5 pts when response_time_hours < 2', () => {
      const score = scoreProvider(
        makeProvider({ city: 'X', service_areas: [], languages_spoken: [], rating: 0, response_time_hours: 1 }),
        makeCtx({ city: 'X', preferred_languages: [], category_id: null }),
      );
      expect(score).toBe(30); // city + fast responder
    });

    it('does not add bonus when response_time_hours >= 2', () => {
      const score = scoreProvider(
        makeProvider({ city: 'X', service_areas: [], languages_spoken: [], rating: 0, response_time_hours: 2 }),
        makeCtx({ city: 'X', preferred_languages: [], category_id: null }),
      );
      expect(score).toBe(25); // city only
    });

    it('does not add bonus when response_time_hours is null', () => {
      const score = scoreProvider(
        makeProvider({ city: 'X', service_areas: [], languages_spoken: [], rating: 0, response_time_hours: null }),
        makeCtx({ city: 'X', preferred_languages: [], category_id: null }),
      );
      expect(score).toBe(25); // city only
    });
  });

  it('perfect score provider gets 100 pts', () => {
    const score = scoreProvider(
      makeProvider({
        category_id: 10,
        city: 'Berlin',
        service_areas: [],
        languages_spoken: ['uk', 'ru'],
        rating: 5,
        response_time_hours: 0.5,
      }),
      makeCtx({
        category_id: 10,
        city: 'Berlin',
        preferred_languages: ['uk', 'ru'],
      }),
    );
    expect(score).toBe(100); // 40 + 25 + 20 + 10 + 5
  });
});

// ------------------------------------------------------------------
// rankProviders tests
// ------------------------------------------------------------------
describe('rankProviders', () => {
  const ctx = makeCtx({ category_id: 10, city: 'Berlin', preferred_languages: ['uk'] });

  it('returns providers sorted by score descending', () => {
    const providers: ProviderForMatching[] = [
      makeProvider({ user_id: 'low', category_id: null, city: 'Munich', languages_spoken: [], rating: 0, response_time_hours: null }),
      makeProvider({ user_id: 'high', category_id: 10, city: 'Berlin', languages_spoken: ['uk'], rating: 5, response_time_hours: 1 }),
      makeProvider({ user_id: 'mid', category_id: 10, city: 'Berlin', languages_spoken: [], rating: 3, response_time_hours: null }),
    ];

    const ranked = rankProviders(providers, ctx, 10);
    expect(ranked[0].user_id).toBe('high');
    expect(ranked[1].user_id).toBe('mid');
  });

  it('limits results to topN', () => {
    const providers = Array.from({ length: 20 }, (_, i) =>
      makeProvider({ user_id: `p${i}`, category_id: 10, city: 'Berlin' }),
    );
    const ranked = rankProviders(providers, ctx, 5);
    expect(ranked).toHaveLength(5);
  });

  it('filters out providers with score 0', () => {
    const providers: ProviderForMatching[] = [
      makeProvider({ user_id: 'no-match', category_id: 99, city: 'Munich', service_areas: [], languages_spoken: [], rating: 0, response_time_hours: null }),
      makeProvider({ user_id: 'match', category_id: 10, city: 'Berlin' }),
    ];
    const ranked = rankProviders(providers, ctx, 10);
    expect(ranked.every((sp) => sp.score > 0)).toBe(true);
    expect(ranked.find((sp) => sp.user_id === 'no-match')).toBeUndefined();
  });

  it('filters out unverified providers when require_verified is true', () => {
    const providers: ProviderForMatching[] = [
      makeProvider({ user_id: 'unverified', is_verified: false }),
      makeProvider({ user_id: 'verified', is_verified: true }),
    ];
    const ranked = rankProviders(providers, { ...ctx, require_verified: true }, 10);
    expect(ranked).toHaveLength(1);
    expect(ranked[0].user_id).toBe('verified');
  });

  it('includes unverified providers when require_verified is false', () => {
    const providers: ProviderForMatching[] = [
      makeProvider({ user_id: 'unverified', is_verified: false }),
      makeProvider({ user_id: 'verified', is_verified: true }),
    ];
    const ranked = rankProviders(providers, { ...ctx, require_verified: false }, 10);
    expect(ranked).toHaveLength(2);
  });

  it('returns empty array when no providers given', () => {
    expect(rankProviders([], ctx, 10)).toEqual([]);
  });

  it('returns score alongside user_id', () => {
    const providers: ProviderForMatching[] = [makeProvider()];
    const ranked = rankProviders(providers, ctx, 10);
    expect(ranked[0]).toHaveProperty('user_id');
    expect(ranked[0]).toHaveProperty('score');
    expect(typeof ranked[0].score).toBe('number');
  });
});
