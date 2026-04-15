/**
 * @jest-environment node
 */

import { NextRequest } from 'next/server';

// Chainable Supabase mock builder
function createChainableMock(resolveValue: any = { data: null, error: null }) {
  const chain: any = {};
  const methods = ['select', 'eq', 'in', 'order', 'range', 'single', 'is', 'neq',
    'insert', 'update', 'delete', 'upsert'];

  methods.forEach((method) => {
    chain[method] = jest.fn().mockReturnValue(chain);
  });

  chain.then = (resolve: any) => resolve(resolveValue);
  return chain;
}

// Response queues per table - each call to from(table) pops the next response
const responseQueues: Record<string, any[]> = {};

function pushResponse(table: string, data: any, error: any = null) {
  if (!responseQueues[table]) responseQueues[table] = [];
  responseQueues[table].push({ data, error });
}

function clearQueues() {
  Object.keys(responseQueues).forEach(key => {
    responseQueues[key] = [];
  });
}

const mockSupabaseFrom = jest.fn((table: string) => {
  const queue = responseQueues[table];
  if (queue && queue.length > 0) {
    const next = queue.shift()!;
    return createChainableMock(next);
  }
  return createChainableMock({ data: null, error: null });
});

const mockGetUser = jest.fn();

jest.mock('@/lib/supabase/server', () => ({
  createServerClient: jest.fn(async () => ({
    from: mockSupabaseFrom,
    auth: { getUser: mockGetUser },
  })),
  createAdminClient: jest.fn(() => ({
    from: mockSupabaseFrom,
  })),
}));

jest.mock('@/lib/rate-limit', () => ({
  rateLimit: jest.fn().mockReturnValue(null),
  RATE_LIMITS: {
    reviews: { maxRequests: 5, windowMs: 3600000 },
  },
}));

import { GET, POST, PUT, PATCH } from '@/app/api/reviews/route';

describe('Reviews API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearQueues();
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-123', email: 'user@example.com' } },
    });
  });

  describe('POST /api/reviews', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1', rating: 5 }),
      });
      const response = await POST(request);

      expect(response.status).toBe(401);
    });

    it('requires provider_id', async () => {
      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ rating: 5 }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('provider_id');
    });

    it('requires rating', async () => {
      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1' }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('rating');
    });

    it('rejects rating of 0 as missing (falsy)', async () => {
      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1', rating: 0 }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('required');
    });

    it('rejects rating above 5', async () => {
      // Queue: 1) provider lookup for self-review check
      pushResponse('providers', { user_id: 'other-user' });

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1', rating: 6 }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('between 1 and 5');
    });

    it('rejects rating below 1', async () => {
      pushResponse('providers', { user_id: 'other-user' });

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1', rating: -1 }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('between 1 and 5');
    });

    it('prevents self-reviews', async () => {
      // Provider owned by the authenticated user
      pushResponse('providers', { user_id: 'user-123' });

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1', rating: 5 }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('cannot review your own');
    });

    it('prevents duplicate reviews with request_id', async () => {
      // 1) provider lookup (not self)
      pushResponse('providers', { user_id: 'other-user' });
      // 2) existing review check - found
      pushResponse('reviews', { id: 'existing-review-1' });

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          provider_id: 'prov-1',
          request_id: 'req-1',
          rating: 5,
        }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('already reviewed');
    });

    it('prevents duplicate reviews without request_id', async () => {
      pushResponse('providers', { user_id: 'other-user' });
      pushResponse('reviews', { id: 'existing-review-2' }); // existing found

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1', rating: 4 }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('already reviewed');
    });

    it('creates review with valid data', async () => {
      // 1) provider lookup (not self)
      pushResponse('providers', { user_id: 'other-user' });
      // 2) existing review check - not found
      pushResponse('reviews', null);
      // 3) insert review - returns created review
      pushResponse('reviews', {
        id: 'review-new',
        provider_id: 'prov-1',
        user_id: 'user-123',
        rating: 5,
        comment: 'Great service!',
      });
      // 4) provider lookup for notification
      pushResponse('providers', { user_id: 'provider-owner', title: 'My Service' });
      // 5) notification insert
      pushResponse('notifications', null);

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          provider_id: 'prov-1',
          rating: 5,
          comment: 'Great service!',
        }),
      });
      const response = await POST(request);

      expect(response.status).toBe(201);
    });

    it('creates notification for provider on new review', async () => {
      pushResponse('providers', { user_id: 'other-user' });
      pushResponse('reviews', null); // no existing review
      pushResponse('reviews', {
        id: 'review-new',
        provider_id: 'prov-1',
        user_id: 'user-123',
        rating: 4,
      });
      pushResponse('providers', { user_id: 'provider-owner-456', title: 'My Service' });
      pushResponse('notifications', null);

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1', rating: 4 }),
      });
      await POST(request);

      expect(mockSupabaseFrom).toHaveBeenCalledWith('notifications');
    });

    it('accepts valid rating of 1', async () => {
      pushResponse('providers', { user_id: 'other-user' });
      pushResponse('reviews', null);
      pushResponse('reviews', { id: 'review-new', rating: 1 });
      pushResponse('providers', { user_id: 'provider-owner', title: 'Service' });
      pushResponse('notifications', null);

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1', rating: 1 }),
      });
      const response = await POST(request);

      expect(response.status).toBe(201);
    });

    it('accepts valid rating of 5', async () => {
      pushResponse('providers', { user_id: 'other-user' });
      pushResponse('reviews', null);
      pushResponse('reviews', { id: 'review-new', rating: 5 });
      pushResponse('providers', { user_id: 'provider-owner', title: 'Service' });
      pushResponse('notifications', null);

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1', rating: 5 }),
      });
      const response = await POST(request);

      expect(response.status).toBe(201);
    });
  });

  describe('PUT /api/reviews', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'PUT',
        body: JSON.stringify({ review_id: 'rev-1', rating: 4 }),
      });
      const response = await PUT(request);

      expect(response.status).toBe(401);
    });

    it('requires review_id', async () => {
      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'PUT',
        body: JSON.stringify({ rating: 4 }),
      });
      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('review_id');
    });

    it('rejects invalid rating on update', async () => {
      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'PUT',
        body: JSON.stringify({ review_id: 'rev-1', rating: 0 }),
      });
      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('between 1 and 5');
    });

    it('returns 404 for non-existent review', async () => {
      // Review lookup returns null (not found)
      pushResponse('reviews', null);

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'PUT',
        body: JSON.stringify({ review_id: 'nonexistent', rating: 4 }),
      });
      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toContain('not found');
    });

    it('prevents editing reviews by other users', async () => {
      pushResponse('reviews', {
        id: 'rev-1',
        user_id: 'other-user-789',
        created_at: new Date().toISOString(),
        provider_response: null,
      });

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'PUT',
        body: JSON.stringify({ review_id: 'rev-1', rating: 4 }),
      });
      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error).toContain('own reviews');
    });

    it('blocks edit after provider response', async () => {
      pushResponse('reviews', {
        id: 'rev-1',
        user_id: 'user-123',
        created_at: new Date().toISOString(),
        provider_response: 'Thank you for the review!',
      });

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'PUT',
        body: JSON.stringify({ review_id: 'rev-1', rating: 3 }),
      });
      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('provider has responded');
    });

    it('blocks edit after 24 hours', async () => {
      const oldDate = new Date(Date.now() - 25 * 60 * 60 * 1000);
      pushResponse('reviews', {
        id: 'rev-1',
        user_id: 'user-123',
        created_at: oldDate.toISOString(),
        provider_response: null,
      });

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'PUT',
        body: JSON.stringify({ review_id: 'rev-1', rating: 4 }),
      });
      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('24 hours');
    });

    it('allows edit within 24 hours', async () => {
      const recentDate = new Date(Date.now() - 1 * 60 * 60 * 1000);
      // 1) review lookup
      pushResponse('reviews', {
        id: 'rev-1',
        user_id: 'user-123',
        created_at: recentDate.toISOString(),
        provider_response: null,
      });
      // 2) update result
      pushResponse('reviews', {
        id: 'rev-1',
        user_id: 'user-123',
        rating: 4,
        comment: 'Updated comment',
      });

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'PUT',
        body: JSON.stringify({ review_id: 'rev-1', rating: 4, comment: 'Updated comment' }),
      });
      const response = await PUT(request);

      expect(response.status).toBe(200);
    });

    it('rejects rating above 5 on update', async () => {
      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'PUT',
        body: JSON.stringify({ review_id: 'rev-1', rating: 6 }),
      });
      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('between 1 and 5');
    });
  });

  describe('GET /api/reviews', () => {
    it('requires provider_id parameter', async () => {
      const request = new NextRequest('http://localhost/api/reviews');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('provider_id');
    });

    it('validates UUID format of provider_id', async () => {
      const request = new NextRequest('http://localhost/api/reviews?provider_id=not-a-uuid');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Invalid provider_id');
    });

    it('accepts valid UUID provider_id', async () => {
      pushResponse('reviews', [
        { id: 'rev-1', rating: 5, comment: 'Great', user: { full_name: 'John', avatar_url: null } },
      ]);

      const request = new NextRequest(
        'http://localhost/api/reviews?provider_id=550e8400-e29b-41d4-a716-446655440000'
      );
      const response = await GET(request);

      expect(response.status).toBe(200);
    });

    it('returns reviews array', async () => {
      pushResponse('reviews', [
        { id: 'rev-2', rating: 4, created_at: '2024-06-01' },
        { id: 'rev-1', rating: 5, created_at: '2024-05-01' },
      ]);

      const request = new NextRequest(
        'http://localhost/api/reviews?provider_id=550e8400-e29b-41d4-a716-446655440000'
      );
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(Array.isArray(data)).toBe(true);
      expect(data).toHaveLength(2);
    });

    it('returns empty array when no reviews exist', async () => {
      pushResponse('reviews', []);

      const request = new NextRequest(
        'http://localhost/api/reviews?provider_id=550e8400-e29b-41d4-a716-446655440000'
      );
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toEqual([]);
    });

    it('rejects non-UUID provider_id with hyphens but wrong format', async () => {
      const request = new NextRequest(
        'http://localhost/api/reviews?provider_id=not-a-real-uuid-string'
      );
      const response = await GET(request);

      expect(response.status).toBe(400);
    });
  });

  describe('PATCH /api/reviews', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'PATCH',
        body: JSON.stringify({ review_id: 'rev-1', response: 'Thank you!' }),
      });
      const response = await PATCH(request);

      expect(response.status).toBe(401);
    });

    it('requires review_id and response', async () => {
      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'PATCH',
        body: JSON.stringify({ review_id: 'rev-1' }),
      });
      const response = await PATCH(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('required');
    });

    it('requires response text', async () => {
      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'PATCH',
        body: JSON.stringify({ response: 'Thank you!' }),
      });
      const response = await PATCH(request);
      const data = await response.json();

      expect(response.status).toBe(400);
    });

    it('rejects response longer than 1000 characters', async () => {
      const longResponse = 'x'.repeat(1001);
      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'PATCH',
        body: JSON.stringify({ review_id: 'rev-1', response: longResponse }),
      });
      const response = await PATCH(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('1000');
    });

    it('accepts response at exactly 1000 characters', async () => {
      // 1) review lookup
      pushResponse('reviews', { provider_id: 'prov-1', provider_response: null });
      // 2) provider ownership check
      pushResponse('providers', { id: 'prov-1', user_id: 'user-123' });
      // 3) update result
      pushResponse('reviews', { id: 'rev-1', provider_response: 'x'.repeat(1000) });

      const response1000 = 'x'.repeat(1000);
      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'PATCH',
        body: JSON.stringify({ review_id: 'rev-1', response: response1000 }),
      });
      const response = await PATCH(request);

      expect(response.status).toBe(200);
    });

    it('returns 404 for non-existent review', async () => {
      pushResponse('reviews', null); // review not found

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'PATCH',
        body: JSON.stringify({ review_id: 'nonexistent', response: 'Thanks!' }),
      });
      const response = await PATCH(request);
      const data = await response.json();

      expect(response.status).toBe(404);
    });

    it('prevents duplicate provider response', async () => {
      pushResponse('reviews', {
        provider_id: 'prov-1',
        provider_response: 'Already responded',
      });

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'PATCH',
        body: JSON.stringify({ review_id: 'rev-1', response: 'New response' }),
      });
      const response = await PATCH(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('already responded');
    });

    it('prevents non-owner from responding', async () => {
      // 1) review lookup
      pushResponse('reviews', { provider_id: 'prov-1', provider_response: null });
      // 2) provider ownership - different user
      pushResponse('providers', { id: 'prov-1', user_id: 'different-user-999' });

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'PATCH',
        body: JSON.stringify({ review_id: 'rev-1', response: 'Thanks!' }),
      });
      const response = await PATCH(request);
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error).toContain('own profile');
    });

    it('allows provider owner to respond', async () => {
      // 1) review lookup
      pushResponse('reviews', { provider_id: 'prov-1', provider_response: null });
      // 2) provider ownership - same user
      pushResponse('providers', { id: 'prov-1', user_id: 'user-123' });
      // 3) update result
      pushResponse('reviews', {
        id: 'rev-1',
        provider_response: 'Thank you!',
        provider_response_at: new Date().toISOString(),
      });

      const request = new NextRequest('http://localhost/api/reviews', {
        method: 'PATCH',
        body: JSON.stringify({ review_id: 'rev-1', response: 'Thank you!' }),
      });
      const response = await PATCH(request);

      expect(response.status).toBe(200);
    });
  });
});
