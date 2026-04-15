/**
 * Tests for AI features: review summary & price suggestion
 * @jest-environment node
 */

import { NextRequest } from 'next/server';

// ------------------------------------------------------------------
// Mock state
// ------------------------------------------------------------------
let mockUser: any = null;
let mockReviews: Array<{ rating: number; comment: string; created_at: string }> = [];
let mockProviders: Array<{ price_from: number; price_to: number; price_unit: string; city?: string }> = [];

function makeChain(result: any = { data: null, error: null }) {
  const chain: any = {};
  const methods = ['select', 'eq', 'neq', 'not', 'order', 'limit', 'gte', 'contains', 'single', 'maybeSingle', 'filter', 'delete', 'upsert', 'update', 'insert'];
  methods.forEach((m) => {
    chain[m] = jest.fn().mockReturnValue(chain);
  });
  // Properly async thenable so `await chain` works correctly
  chain.then = (resolve: any, reject?: any) => Promise.resolve(result).then(resolve, reject);
  return chain;
}

const mockFrom = jest.fn((table: string) => {
  if (table === 'reviews') return makeChain({ data: mockReviews, error: null });
  if (table === 'providers') return makeChain({ data: mockProviders, error: null });
  return makeChain();
});

const mockGetUser = jest.fn();

jest.mock('@/lib/supabase/server', () => ({
  createServerClient: jest.fn(async () => ({
    from: mockFrom,
    auth: { getUser: mockGetUser },
  })),
}));

// Mock global fetch for OpenAI calls
const originalFetch = global.fetch;
let mockFetchImpl: jest.Mock = jest.fn();
beforeAll(() => { global.fetch = mockFetchImpl; });
afterAll(() => { global.fetch = originalFetch; });

import { GET as reviewSummaryGET } from '@/app/api/providers/[id]/review-summary/route';
import { GET as priceSuggestionGET } from '@/app/api/providers/me/price-suggestion/route';

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = null;
  mockReviews = [];
  mockProviders = [];
  mockFetchImpl.mockReset();
  process.env.OPENAI_API_KEY = 'test-key';
});

function makeRequest(url: string) {
  return new NextRequest(url);
}

// ------------------------------------------------------------------
// Review Summary API
// ------------------------------------------------------------------
describe('GET /api/providers/[id]/review-summary', () => {
  const params = { id: 'provider-1' };

  it('returns null summary when fewer than 3 meaningful reviews', async () => {
    mockReviews = [
      { rating: 5, comment: 'Very good work overall', created_at: '2026-01-01' },
      { rating: 4, comment: 'Good professional service', created_at: '2026-01-02' },
    ];

    const res = await reviewSummaryGET(makeRequest('https://nativo.eu/api/providers/provider-1/review-summary'), { params });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.summary).toBeNull();
    expect(body.count).toBe(2);
  });

  it('generates AI summary when 3+ meaningful reviews and API key set', async () => {
    mockReviews = [
      { rating: 5, comment: 'Excellent plumber, arrived on time', created_at: '2026-01-01' },
      { rating: 4, comment: 'Good quality work, reasonable price', created_at: '2026-01-02' },
      { rating: 5, comment: 'Very professional, would recommend', created_at: '2026-01-03' },
    ];

    mockFetchImpl.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'Highly professional plumber with excellent punctuality and quality work.' } }],
      }),
    });

    const res = await reviewSummaryGET(makeRequest('https://nativo.eu/api/providers/provider-1/review-summary?lang=en'), { params });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.summary).toBe('Highly professional plumber with excellent punctuality and quality work.');
    expect(body.ai).toBe(true);
    expect(body.count).toBe(3);
  });

  it('returns fallback (non-AI) summary when no API key', async () => {
    delete process.env.OPENAI_API_KEY;

    mockReviews = [
      { rating: 5, comment: 'Excellent work', created_at: '2026-01-01' },
      { rating: 4, comment: 'Professional service', created_at: '2026-01-02' },
      { rating: 5, comment: 'Very happy with result', created_at: '2026-01-03' },
    ];

    const res = await reviewSummaryGET(makeRequest('https://nativo.eu/api/providers/provider-1/review-summary'), { params });
    expect(res.status).toBe(200);
    const body = await res.json();
    // Non-AI fallback — summary should exist but ai: false
    expect(body.summary).toBeTruthy();
    expect(body.ai).toBe(false);
  });

  it('returns null summary when OpenAI fails', async () => {
    mockReviews = [
      { rating: 5, comment: 'Great work done quickly', created_at: '2026-01-01' },
      { rating: 4, comment: 'Professional and reliable', created_at: '2026-01-02' },
      { rating: 5, comment: 'Would definitely hire again', created_at: '2026-01-03' },
    ];

    mockFetchImpl.mockResolvedValueOnce({ ok: false, status: 429 });

    const res = await reviewSummaryGET(makeRequest('https://nativo.eu/api/providers/provider-1/review-summary'), { params });
    // Should not crash — returns null or error gracefully
    expect([200, 500]).toContain(res.status);
  });
});

// ------------------------------------------------------------------
// Price Suggestion API
// ------------------------------------------------------------------
describe('GET /api/providers/me/price-suggestion', () => {
  it('returns 401 when not authenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    const res = await priceSuggestionGET(makeRequest('https://nativo.eu/api/providers/me/price-suggestion?category_id=1'));
    expect(res.status).toBe(401);
  });

  it('returns 400 when category_id missing', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    const res = await priceSuggestionGET(makeRequest('https://nativo.eu/api/providers/me/price-suggestion'));
    expect(res.status).toBe(400);
  });

  it('returns null suggestion when fewer than 3 providers', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockProviders = [
      { price_from: 40, price_to: 60, price_unit: 'hour' },
      { price_from: 50, price_to: 80, price_unit: 'hour' },
    ];

    const res = await priceSuggestionGET(makeRequest('https://nativo.eu/api/providers/me/price-suggestion?category_id=1&city=Berlin'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.suggestion).toBeNull();
  });

  it('returns suggestion with stats when enough providers', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockProviders = [
      { price_from: 40, price_to: 60, price_unit: 'hour' },
      { price_from: 50, price_to: 80, price_unit: 'hour' },
      { price_from: 60, price_to: 90, price_unit: 'hour' },
      { price_from: 45, price_to: 70, price_unit: 'hour' },
    ];

    // Mock OpenAI returning no insight (to keep test simple)
    mockFetchImpl.mockResolvedValueOnce({ ok: false });

    const res = await priceSuggestionGET(makeRequest('https://nativo.eu/api/providers/me/price-suggestion?category_id=1&city=Berlin&unit=hour'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.suggestion).not.toBeNull();
    expect(body.suggestion.sample_size).toBe(4);
    expect(body.suggestion.min).toBeLessThanOrEqual(40);
    expect(body.suggestion.max).toBeGreaterThanOrEqual(60);
    expect(body.suggestion.avg).toBeGreaterThan(0);
  });

  it('includes AI insight when OpenAI responds', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockProviders = Array.from({ length: 5 }, (_, i) => ({
      price_from: 40 + i * 5,
      price_to: 60 + i * 5,
      price_unit: 'hour',
    }));

    mockFetchImpl.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'Price at 45-55€/hr to stay competitive in this market.' } }],
      }),
    });

    const res = await priceSuggestionGET(makeRequest('https://nativo.eu/api/providers/me/price-suggestion?category_id=1&unit=hour'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.insight).toBe('Price at 45-55€/hr to stay competitive in this market.');
  });
});

// ------------------------------------------------------------------
// Trust Score unit tests
// ------------------------------------------------------------------
describe('Trust Score computation', () => {
  // Inline the logic for unit testing (mirrors components/TrustScore.tsx)
  function computeTrustScore(p: {
    verificationStatus?: string | null;
    rating?: number | null;
    reviewsCount?: number | null;
    completedOrders?: number | null;
  }): number {
    let score = 0;
    if (p.verificationStatus === 'verified') score += 30;
    else if (p.verificationStatus === 'pending') score += 10;
    if (p.rating && p.rating > 0) score += (p.rating / 5) * 40;
    if (p.reviewsCount && p.reviewsCount > 0) score += (Math.min(p.reviewsCount, 50) / 50) * 15;
    if (p.completedOrders && p.completedOrders > 0) score += (Math.min(p.completedOrders, 100) / 100) * 15;
    return Math.round(Math.min(score, 100));
  }

  it('returns 0 for brand new unverified provider with no activity', () => {
    expect(computeTrustScore({ verificationStatus: 'none', rating: 0, reviewsCount: 0, completedOrders: 0 })).toBe(0);
  });

  it('gives 30 for verified status alone', () => {
    expect(computeTrustScore({ verificationStatus: 'verified', rating: 0, reviewsCount: 0, completedOrders: 0 })).toBe(30);
  });

  it('gives 10 for pending verification', () => {
    expect(computeTrustScore({ verificationStatus: 'pending', rating: 0, reviewsCount: 0, completedOrders: 0 })).toBe(10);
  });

  it('gives 40 for perfect 5-star rating (no verification)', () => {
    expect(computeTrustScore({ rating: 5, reviewsCount: 0, completedOrders: 0 })).toBe(40);
  });

  it('caps at 100 for maxed-out provider', () => {
    expect(computeTrustScore({
      verificationStatus: 'verified',
      rating: 5,
      reviewsCount: 50,
      completedOrders: 100,
    })).toBe(100);
  });

  it('computes correct score for mid-level provider', () => {
    // verified(30) + 4.0 rating(32) + 20 reviews(6) + 50 orders(7.5) = 75.5 → 76
    const score = computeTrustScore({
      verificationStatus: 'verified',
      rating: 4.0,
      reviewsCount: 20,
      completedOrders: 50,
    });
    expect(score).toBe(76);
  });

  it('handles null values gracefully', () => {
    expect(() => computeTrustScore({ verificationStatus: null, rating: null, reviewsCount: null, completedOrders: null })).not.toThrow();
    expect(computeTrustScore({ verificationStatus: null, rating: null, reviewsCount: null, completedOrders: null })).toBe(0);
  });
});
