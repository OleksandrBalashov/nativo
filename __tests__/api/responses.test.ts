/**
 * @jest-environment node
 */

import { NextRequest } from 'next/server';

// Chainable Supabase mock builder
function createChainableMock(resolveValue: any = { data: null, error: null }) {
  const chain: any = {};
  const methods = [
    'select', 'eq', 'in', 'order', 'range', 'single', 'is', 'neq',
    'insert', 'update', 'delete', 'upsert', 'or', 'limit',
  ];

  methods.forEach((method) => {
    chain[method] = jest.fn().mockReturnValue(chain);
  });

  chain.then = (resolve: any) => resolve(resolveValue);
  return chain;
}

// Response queues per table
const responseQueues: Record<string, any[]> = {};

function pushResponse(table: string, data: any, error: any = null) {
  if (!responseQueues[table]) responseQueues[table] = [];
  responseQueues[table].push({ data, error });
}

function clearQueues() {
  Object.keys(responseQueues).forEach((key) => {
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
const mockRpc = jest.fn().mockResolvedValue({ data: null, error: null });

jest.mock('@/lib/supabase/server', () => ({
  createServerClient: jest.fn(async () => ({
    from: mockSupabaseFrom,
    auth: { getUser: mockGetUser },
    rpc: mockRpc,
  })),
  createAdminClient: jest.fn(() => ({
    from: mockSupabaseFrom,
    rpc: mockRpc,
  })),
}));

jest.mock('@/lib/rate-limit', () => ({
  rateLimit: jest.fn().mockReturnValue(null),
  RATE_LIMITS: {
    createContent: { maxRequests: 10, windowMs: 3600000 },
  },
}));

jest.mock('@/lib/notifications', () => ({
  notifyUser: jest.fn().mockResolvedValue(undefined),
}));

import { GET, POST } from '@/app/api/responses/route';
import { POST as ACCEPT_RESPONSE } from '@/app/api/responses/[id]/accept/route';

describe('Responses API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearQueues();
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-123', email: 'user@example.com' } },
    });
  });

  describe('POST /api/responses', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest('http://localhost/api/responses', {
        method: 'POST',
        body: JSON.stringify({ request_id: 'req-1', message: 'I can help' }),
      });
      const response = await POST(request);

      expect(response.status).toBe(401);
    });

    it('requires request_id and message', async () => {
      const request = new NextRequest('http://localhost/api/responses', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('request_id');
      expect(data.error).toContain('message');
    });

    it('requires message when request_id is given', async () => {
      const request = new NextRequest('http://localhost/api/responses', {
        method: 'POST',
        body: JSON.stringify({ request_id: 'req-1' }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('message');
    });

    it('rejects negative price', async () => {
      const request = new NextRequest('http://localhost/api/responses', {
        method: 'POST',
        body: JSON.stringify({ request_id: 'req-1', message: 'Help', price: -10 }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('non-negative');
    });

    it('rejects price exceeding maximum', async () => {
      const request = new NextRequest('http://localhost/api/responses', {
        method: 'POST',
        body: JSON.stringify({ request_id: 'req-1', message: 'Help', price: 2000000 }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('maximum');
    });

    it('requires user to be a provider', async () => {
      // Provider lookup returns null (user is not a provider)
      pushResponse('providers', null);

      const request = new NextRequest('http://localhost/api/responses', {
        method: 'POST',
        body: JSON.stringify({ request_id: 'req-1', message: 'I can help' }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error).toContain('provider');
    });

    it('rejects unverified providers on verified-only requests', async () => {
      // 1) provider lookup - unverified
      pushResponse('providers', { id: 'prov-1', is_verified: false });
      // 2) request lookup - requires verified
      pushResponse('requests', { require_verified: true, status: 'open' });

      const request = new NextRequest('http://localhost/api/responses', {
        method: 'POST',
        body: JSON.stringify({ request_id: 'req-1', message: 'I can help' }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error).toContain('verified');
    });

    it('rejects response to non-open request', async () => {
      // 1) provider lookup
      pushResponse('providers', { id: 'prov-1', is_verified: true });
      // 2) request lookup - status is in_progress
      pushResponse('requests', { require_verified: false, status: 'in_progress' });

      const request = new NextRequest('http://localhost/api/responses', {
        method: 'POST',
        body: JSON.stringify({ request_id: 'req-1', message: 'I can help' }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('no longer accepting');
    });

    it('prevents duplicate responses to the same request', async () => {
      // 1) provider lookup
      pushResponse('providers', { id: 'prov-1', is_verified: true });
      // 2) request lookup
      pushResponse('requests', { require_verified: false, status: 'open' });
      // 3) response limits
      pushResponse('response_limits', { responses_used: 0, responses_limit: 5 });
      // 4) existing response check - found
      pushResponse('responses', { id: 'existing-response' });

      const request = new NextRequest('http://localhost/api/responses', {
        method: 'POST',
        body: JSON.stringify({ request_id: 'req-1', message: 'I can help' }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('already responded');
    });

    it('returns 429 when monthly response limit is reached', async () => {
      // 1) provider lookup
      pushResponse('providers', { id: 'prov-1', is_verified: true });
      // 2) request lookup
      pushResponse('requests', { require_verified: false, status: 'open' });
      // 3) response limits - at limit
      pushResponse('response_limits', { responses_used: 5, responses_limit: 5 });

      const request = new NextRequest('http://localhost/api/responses', {
        method: 'POST',
        body: JSON.stringify({ request_id: 'req-1', message: 'I can help' }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(429);
      expect(data.error).toContain('limit');
    });

    it('creates response successfully', async () => {
      // 1) provider lookup
      pushResponse('providers', { id: 'prov-1', is_verified: true });
      // 2) request lookup
      pushResponse('requests', { require_verified: false, status: 'open' });
      // 3) response limits - under limit
      pushResponse('response_limits', { responses_used: 2, responses_limit: 5 });
      // 4) existing response check - none found
      pushResponse('responses', null);
      // 5) insert response
      pushResponse('responses', {
        id: 'resp-new',
        request_id: 'req-1',
        provider_id: 'prov-1',
        message: 'I can help',
      });
      // 6) increment response usage
      pushResponse('response_limits', null);
      // 7) request data for notification
      pushResponse('requests', { id: 'req-1', title: 'Fix my sink', user_id: 'requester-456' });

      const request = new NextRequest('http://localhost/api/responses', {
        method: 'POST',
        body: JSON.stringify({ request_id: 'req-1', message: 'I can help', price: 50 }),
      });
      const response = await POST(request);

      expect(response.status).toBe(201);
    });

    it('accepts valid price of zero', async () => {
      // price: 0 should be allowed (it's non-negative)
      const request = new NextRequest('http://localhost/api/responses', {
        method: 'POST',
        body: JSON.stringify({ request_id: 'req-1', message: 'Free help', price: 0 }),
      });

      // We need provider and request data in queue
      pushResponse('providers', { id: 'prov-1', is_verified: true });
      pushResponse('requests', { require_verified: false, status: 'open' });
      pushResponse('response_limits', { responses_used: 0, responses_limit: 5 });
      pushResponse('responses', null); // no existing
      pushResponse('responses', { id: 'resp-new', message: 'Free help' });
      pushResponse('response_limits', null);
      pushResponse('requests', { id: 'req-1', title: 'Help', user_id: 'other' });

      const response = await POST(request);

      expect(response.status).toBe(201);
    });
  });

  describe('GET /api/responses', () => {
    it('requires request_id parameter', async () => {
      const request = new NextRequest('http://localhost/api/responses');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('request_id');
    });

    it('validates UUID format of request_id', async () => {
      const request = new NextRequest('http://localhost/api/responses?request_id=not-a-uuid');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('Invalid request_id');
    });

    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest(
        'http://localhost/api/responses?request_id=550e8400-e29b-41d4-a716-446655440000'
      );
      const response = await GET(request);

      expect(response.status).toBe(401);
    });

    it('returns 404 when request does not exist', async () => {
      // Request lookup returns null
      pushResponse('requests', null);

      const request = new NextRequest(
        'http://localhost/api/responses?request_id=550e8400-e29b-41d4-a716-446655440000'
      );
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toContain('not found');
    });

    it('denies access to non-owners and non-responding providers', async () => {
      // 1) request lookup - owned by someone else
      pushResponse('requests', { user_id: 'other-user' });
      // 2) check if user is responding provider - no responses
      pushResponse('responses', null);
      // 3) check if user owns provider that responded
      pushResponse('providers', []);

      const request = new NextRequest(
        'http://localhost/api/responses?request_id=550e8400-e29b-41d4-a716-446655440000'
      );
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error).toContain('Forbidden');
    });

    it('returns responses for request owner', async () => {
      // 1) request lookup - owned by current user
      pushResponse('requests', { user_id: 'user-123' });
      // 2) fetch responses
      pushResponse('responses', [
        { id: 'resp-1', message: 'I can help', provider: { id: 'prov-1', title: 'Service' } },
        { id: 'resp-2', message: 'Me too', provider: { id: 'prov-2', title: 'Other' } },
      ]);

      const request = new NextRequest(
        'http://localhost/api/responses?request_id=550e8400-e29b-41d4-a716-446655440000'
      );
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(Array.isArray(data)).toBe(true);
      expect(data).toHaveLength(2);
    });
  });

  describe('POST /api/responses/[id]/accept', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest('http://localhost/api/responses/resp-1/accept', {
        method: 'POST',
      });
      const response = await ACCEPT_RESPONSE(request, { params: { id: 'resp-1' } });

      expect(response.status).toBe(401);
    });

    it('returns 404 when response does not exist', async () => {
      pushResponse('responses', null);

      const request = new NextRequest('http://localhost/api/responses/nonexistent/accept', {
        method: 'POST',
      });
      const response = await ACCEPT_RESPONSE(request, { params: { id: 'nonexistent' } });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toContain('not found');
    });

    it('only allows request owner to accept', async () => {
      pushResponse('responses', {
        id: 'resp-1',
        is_accepted: false,
        request_id: 'req-1',
        request: { user_id: 'other-user', title: 'Request', status: 'open' },
        provider: { id: 'prov-1', user_id: 'provider-user' },
      });

      const request = new NextRequest('http://localhost/api/responses/resp-1/accept', {
        method: 'POST',
      });
      const response = await ACCEPT_RESPONSE(request, { params: { id: 'resp-1' } });
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error).toContain('own requests');
    });

    it('returns success if response is already accepted (idempotent)', async () => {
      pushResponse('responses', {
        id: 'resp-1',
        is_accepted: true,
        request_id: 'req-1',
        request: { user_id: 'user-123', title: 'Request', status: 'in_progress' },
        provider: { id: 'prov-1', user_id: 'provider-user' },
      });

      const request = new NextRequest('http://localhost/api/responses/resp-1/accept', {
        method: 'POST',
      });
      const response = await ACCEPT_RESPONSE(request, { params: { id: 'resp-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.already_accepted).toBe(true);
    });

    it('rejects acceptance on non-open requests', async () => {
      pushResponse('responses', {
        id: 'resp-1',
        is_accepted: false,
        request_id: 'req-1',
        request: { user_id: 'user-123', title: 'Request', status: 'completed' },
        provider: { id: 'prov-1', user_id: 'provider-user' },
      });

      const request = new NextRequest('http://localhost/api/responses/resp-1/accept', {
        method: 'POST',
      });
      const response = await ACCEPT_RESPONSE(request, { params: { id: 'resp-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('open requests');
    });

    it('returns 409 when another response was already accepted', async () => {
      // 1) response lookup
      pushResponse('responses', {
        id: 'resp-1',
        is_accepted: false,
        request_id: 'req-1',
        request: { user_id: 'user-123', title: 'Request', status: 'open' },
        provider: { id: 'prov-1', user_id: 'provider-user' },
      });
      // 2) check for already accepted response - found one
      pushResponse('responses', [{ id: 'resp-other' }]);

      const request = new NextRequest('http://localhost/api/responses/resp-1/accept', {
        method: 'POST',
      });
      const response = await ACCEPT_RESPONSE(request, { params: { id: 'resp-1' } });
      const data = await response.json();

      expect(response.status).toBe(409);
      expect(data.error).toContain('already been accepted');
    });
  });
});
