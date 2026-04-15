/**
 * @jest-environment node
 */

import { NextRequest } from 'next/server';

// Chainable Supabase mock builder
function createChainableMock(resolveValue: any = { data: null, error: null }) {
  const chain: any = {};
  const methods = [
    'select', 'eq', 'in', 'order', 'range', 'single', 'is', 'neq',
    'insert', 'update', 'delete', 'upsert', 'or', 'limit', 'ilike',
  ];

  methods.forEach((method) => {
    chain[method] = jest.fn().mockReturnValue(chain);
  });

  chain.then = (resolve: any) => resolve(resolveValue);
  return chain;
}

// Response queues per table
const responseQueues: Record<string, any[]> = {};

function pushResponse(table: string, data: any, error: any = null, count: number | null = null) {
  if (!responseQueues[table]) responseQueues[table] = [];
  responseQueues[table].push({ data, error, count });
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
    createContent: { maxRequests: 10, windowMs: 3600000 },
  },
}));

jest.mock('@/lib/notifications', () => ({
  notifyUser: jest.fn().mockResolvedValue(undefined),
}));

import { GET, POST, PATCH } from '@/app/api/requests/route';
import { POST as CANCEL_REQUEST } from '@/app/api/requests/[id]/cancel/route';
import { POST as COMPLETE_REQUEST } from '@/app/api/requests/[id]/complete/route';
import { POST as REPUBLISH_REQUEST } from '@/app/api/requests/[id]/republish/route';

describe('Requests API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearQueues();
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-123', email: 'user@example.com' } },
    });
  });

  describe('POST /api/requests', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest('http://localhost/api/requests', {
        method: 'POST',
        body: JSON.stringify({ title: 'Need help', description: 'Desc', city: 'Berlin' }),
      });
      const response = await POST(request);

      expect(response.status).toBe(401);
    });

    it('requires title, description, and city', async () => {
      const request = new NextRequest('http://localhost/api/requests', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('title');
      expect(data.error).toContain('description');
      expect(data.error).toContain('city');
    });

    it('requires description when title is given', async () => {
      const request = new NextRequest('http://localhost/api/requests', {
        method: 'POST',
        body: JSON.stringify({ title: 'Help' }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('description');
    });

    it('requires city when title and description are given', async () => {
      const request = new NextRequest('http://localhost/api/requests', {
        method: 'POST',
        body: JSON.stringify({ title: 'Help', description: 'Need plumbing' }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('city');
    });

    it('rejects negative budget_from', async () => {
      const request = new NextRequest('http://localhost/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Help',
          description: 'Need plumbing',
          city: 'Berlin',
          budget_from: -10,
        }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('negative');
    });

    it('rejects negative budget_to', async () => {
      const request = new NextRequest('http://localhost/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Help',
          description: 'Need plumbing',
          city: 'Berlin',
          budget_to: -5,
        }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('negative');
    });

    it('rejects budget_from greater than budget_to', async () => {
      const request = new NextRequest('http://localhost/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Help',
          description: 'Need plumbing',
          city: 'Berlin',
          budget_from: 100,
          budget_to: 50,
        }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('budget_from');
    });

    it('creates request successfully', async () => {
      // 1) insert request
      pushResponse('requests', {
        id: 'req-new',
        title: 'Fix my sink',
        description: 'Leaking kitchen sink',
        city: 'Berlin',
        user_id: 'user-123',
        status: 'open',
      });
      // 2) provider notification query
      pushResponse('providers', []);

      const request = new NextRequest('http://localhost/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Fix my sink',
          description: 'Leaking kitchen sink',
          city: 'Berlin',
        }),
      });
      const response = await POST(request);

      expect(response.status).toBe(201);
    });

    it('notifies relevant providers about new request', async () => {
      // 1) insert request
      pushResponse('requests', {
        id: 'req-new',
        title: 'Fix my sink',
        description: 'Leaking kitchen sink',
        city: 'Berlin',
        user_id: 'user-123',
      });
      // 2) provider lookup for notification
      pushResponse('providers', [
        { user_id: 'provider-1' },
        { user_id: 'provider-2' },
      ]);

      const request = new NextRequest('http://localhost/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Fix my sink',
          description: 'Leaking kitchen sink',
          city: 'Berlin',
          category_id: 1,
        }),
      });
      const response = await POST(request);

      expect(response.status).toBe(201);
      expect(mockSupabaseFrom).toHaveBeenCalledWith('providers');
    });
  });

  describe('GET /api/requests', () => {
    it('returns requests list with pagination', async () => {
      // 1) requests query
      pushResponse('requests', [
        { id: 'req-1', title: 'Help 1', status: 'open' },
        { id: 'req-2', title: 'Help 2', status: 'open' },
      ], null, 2);

      const request = new NextRequest('http://localhost/api/requests');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toHaveProperty('data');
      expect(data).toHaveProperty('pagination');
      expect(data.pagination).toHaveProperty('page');
      expect(data.pagination).toHaveProperty('limit');
      expect(data.pagination).toHaveProperty('total');
      expect(data.pagination).toHaveProperty('totalPages');
    });

    it('defaults to page 1 and limit 10', async () => {
      pushResponse('requests', [], null, 0);

      const request = new NextRequest('http://localhost/api/requests');
      const response = await GET(request);
      const data = await response.json();

      expect(data.pagination.page).toBe(1);
      expect(data.pagination.limit).toBe(10);
    });

    it('accepts custom page parameter', async () => {
      pushResponse('requests', [], null, 0);

      const request = new NextRequest('http://localhost/api/requests?page=3');
      const response = await GET(request);
      const data = await response.json();

      expect(data.pagination.page).toBe(3);
    });

    it('clamps page to minimum of 1', async () => {
      pushResponse('requests', [], null, 0);

      const request = new NextRequest('http://localhost/api/requests?page=-5');
      const response = await GET(request);
      const data = await response.json();

      expect(data.pagination.page).toBe(1);
    });

    it('accepts custom limit parameter', async () => {
      pushResponse('requests', [], null, 0);

      const request = new NextRequest('http://localhost/api/requests?limit=50');
      const response = await GET(request);
      const data = await response.json();

      expect(data.pagination.limit).toBe(50);
    });

    it('clamps limit to maximum of 100', async () => {
      pushResponse('requests', [], null, 0);

      const request = new NextRequest('http://localhost/api/requests?limit=500');
      const response = await GET(request);
      const data = await response.json();

      expect(data.pagination.limit).toBe(100);
    });

    it('filters by category slug', async () => {
      // 1) category lookup
      pushResponse('categories', { id: 1 });
      // 2) requests query
      pushResponse('requests', [], null, 0);

      const request = new NextRequest('http://localhost/api/requests?category=plumber');
      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(mockSupabaseFrom).toHaveBeenCalledWith('categories');
    });

    it('filters by city', async () => {
      pushResponse('requests', [], null, 0);

      const request = new NextRequest('http://localhost/api/requests?city=Berlin');
      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(mockSupabaseFrom).toHaveBeenCalledWith('requests');
    });

    it('calculates totalPages correctly', async () => {
      pushResponse('requests', [], null, 50);

      const request = new NextRequest('http://localhost/api/requests?limit=10');
      const response = await GET(request);
      const data = await response.json();

      expect(data.pagination.totalPages).toBe(Math.ceil(50 / 10));
    });
  });

  describe('PATCH /api/requests', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest('http://localhost/api/requests', {
        method: 'PATCH',
        body: JSON.stringify({ request_id: 'req-1', title: 'Updated' }),
      });
      const response = await PATCH(request);

      expect(response.status).toBe(401);
    });

    it('requires request_id', async () => {
      const request = new NextRequest('http://localhost/api/requests', {
        method: 'PATCH',
        body: JSON.stringify({ title: 'Updated' }),
      });
      const response = await PATCH(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('request_id');
    });

    it('returns 404 for non-existent request', async () => {
      pushResponse('requests', null);

      const request = new NextRequest('http://localhost/api/requests', {
        method: 'PATCH',
        body: JSON.stringify({ request_id: 'nonexistent', title: 'Updated' }),
      });
      const response = await PATCH(request);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toContain('not found');
    });

    it('prevents editing requests by other users', async () => {
      pushResponse('requests', {
        id: 'req-1',
        user_id: 'other-user',
        status: 'open',
        responses_count: 0,
      });

      const request = new NextRequest('http://localhost/api/requests', {
        method: 'PATCH',
        body: JSON.stringify({ request_id: 'req-1', title: 'Updated' }),
      });
      const response = await PATCH(request);
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error).toContain('own requests');
    });

    it('prevents editing request with existing responses', async () => {
      pushResponse('requests', {
        id: 'req-1',
        user_id: 'user-123',
        status: 'open',
        responses_count: 3,
      });

      const request = new NextRequest('http://localhost/api/requests', {
        method: 'PATCH',
        body: JSON.stringify({ request_id: 'req-1', title: 'Updated' }),
      });
      const response = await PATCH(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('responses');
    });

    it('prevents editing non-open request', async () => {
      pushResponse('requests', {
        id: 'req-1',
        user_id: 'user-123',
        status: 'in_progress',
        responses_count: 0,
      });

      const request = new NextRequest('http://localhost/api/requests', {
        method: 'PATCH',
        body: JSON.stringify({ request_id: 'req-1', title: 'Updated' }),
      });
      const response = await PATCH(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('open');
    });

    it('updates request successfully', async () => {
      // 1) request lookup
      pushResponse('requests', {
        id: 'req-1',
        user_id: 'user-123',
        status: 'open',
        responses_count: 0,
      });
      // 2) update result
      pushResponse('requests', {
        id: 'req-1',
        title: 'Updated Title',
        description: 'Updated',
        city: 'Berlin',
      });

      const request = new NextRequest('http://localhost/api/requests', {
        method: 'PATCH',
        body: JSON.stringify({
          request_id: 'req-1',
          title: 'Updated Title',
        }),
      });
      const response = await PATCH(request);

      expect(response.status).toBe(200);
    });
  });

  describe('POST /api/requests/[id]/cancel', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest('http://localhost/api/requests/req-1/cancel', {
        method: 'POST',
      });
      const response = await CANCEL_REQUEST(request, { params: { id: 'req-1' } });

      expect(response.status).toBe(401);
    });

    it('returns 404 when request does not exist', async () => {
      pushResponse('requests', null);

      const request = new NextRequest('http://localhost/api/requests/nonexistent/cancel', {
        method: 'POST',
      });
      const response = await CANCEL_REQUEST(request, { params: { id: 'nonexistent' } });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toContain('not found');
    });

    it('only allows owner to cancel', async () => {
      pushResponse('requests', {
        id: 'req-1',
        user_id: 'other-user',
        status: 'open',
        title: 'Request',
      });

      const request = new NextRequest('http://localhost/api/requests/req-1/cancel', {
        method: 'POST',
      });
      const response = await CANCEL_REQUEST(request, { params: { id: 'req-1' } });
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error).toContain('own requests');
    });

    it('only cancels open or in_progress requests', async () => {
      pushResponse('requests', {
        id: 'req-1',
        user_id: 'user-123',
        status: 'completed',
        title: 'Request',
      });

      const request = new NextRequest('http://localhost/api/requests/req-1/cancel', {
        method: 'POST',
      });
      const response = await CANCEL_REQUEST(request, { params: { id: 'req-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('open or in-progress');
    });

    it('cancels open request successfully', async () => {
      // 1) request lookup
      pushResponse('requests', {
        id: 'req-1',
        user_id: 'user-123',
        status: 'open',
        title: 'Fix sink',
      });
      // 2) update request status
      pushResponse('requests', null);

      const request = new NextRequest('http://localhost/api/requests/req-1/cancel', {
        method: 'POST',
      });
      const response = await CANCEL_REQUEST(request, { params: { id: 'req-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
    });

    it('cancels in_progress request and notifies provider', async () => {
      // 1) request lookup
      pushResponse('requests', {
        id: 'req-1',
        user_id: 'user-123',
        status: 'in_progress',
        title: 'Fix sink',
      });
      // 2) update request status
      pushResponse('requests', null);
      // 3) find accepted response for notification
      pushResponse('responses', {
        provider: { user_id: 'provider-456' },
      });

      const request = new NextRequest('http://localhost/api/requests/req-1/cancel', {
        method: 'POST',
      });
      const response = await CANCEL_REQUEST(request, { params: { id: 'req-1' } });

      expect(response.status).toBe(200);
    });
  });

  describe('POST /api/requests/[id]/complete', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest('http://localhost/api/requests/req-1/complete', {
        method: 'POST',
      });
      const response = await COMPLETE_REQUEST(request, { params: { id: 'req-1' } });

      expect(response.status).toBe(401);
    });

    it('returns 404 when request does not exist', async () => {
      pushResponse('requests', null);

      const request = new NextRequest('http://localhost/api/requests/nonexistent/complete', {
        method: 'POST',
      });
      const response = await COMPLETE_REQUEST(request, { params: { id: 'nonexistent' } });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toContain('not found');
    });

    it('only allows owner to complete', async () => {
      pushResponse('requests', {
        id: 'req-1',
        user_id: 'other-user',
        status: 'in_progress',
        title: 'Request',
      });

      const request = new NextRequest('http://localhost/api/requests/req-1/complete', {
        method: 'POST',
      });
      const response = await COMPLETE_REQUEST(request, { params: { id: 'req-1' } });
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error).toContain('own requests');
    });

    it('only completes in_progress requests', async () => {
      pushResponse('requests', {
        id: 'req-1',
        user_id: 'user-123',
        status: 'open',
        title: 'Request',
      });

      const request = new NextRequest('http://localhost/api/requests/req-1/complete', {
        method: 'POST',
      });
      const response = await COMPLETE_REQUEST(request, { params: { id: 'req-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('in-progress');
    });

    it('completes request successfully and notifies provider', async () => {
      // 1) request lookup
      pushResponse('requests', {
        id: 'req-1',
        user_id: 'user-123',
        status: 'in_progress',
        title: 'Fix sink',
      });
      // 2) update request status
      pushResponse('requests', null);
      // 3) find accepted response for notification
      pushResponse('responses', {
        provider: { user_id: 'provider-456' },
      });

      const request = new NextRequest('http://localhost/api/requests/req-1/complete', {
        method: 'POST',
      });
      const response = await COMPLETE_REQUEST(request, { params: { id: 'req-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
    });
  });

  describe('POST /api/requests/[id]/republish', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest('http://localhost/api/requests/req-1/republish', {
        method: 'POST',
      });
      const response = await REPUBLISH_REQUEST(request, { params: { id: 'req-1' } });

      expect(response.status).toBe(401);
    });

    it('returns 404 when request does not exist', async () => {
      pushResponse('requests', null, { message: 'Not found' });

      const request = new NextRequest('http://localhost/api/requests/nonexistent/republish', {
        method: 'POST',
      });
      const response = await REPUBLISH_REQUEST(request, { params: { id: 'nonexistent' } });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toContain('not found');
    });

    it('only allows owner to republish', async () => {
      pushResponse('requests', {
        id: 'req-1',
        user_id: 'other-user',
        status: 'cancelled',
        title: 'Request',
        city: 'Berlin',
      });

      const request = new NextRequest('http://localhost/api/requests/req-1/republish', {
        method: 'POST',
      });
      const response = await REPUBLISH_REQUEST(request, { params: { id: 'req-1' } });
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error).toContain('own requests');
    });

    it('only republishes cancelled or completed requests', async () => {
      pushResponse('requests', {
        id: 'req-1',
        user_id: 'user-123',
        status: 'open',
        title: 'Request',
        city: 'Berlin',
      });

      const request = new NextRequest('http://localhost/api/requests/req-1/republish', {
        method: 'POST',
      });
      const response = await REPUBLISH_REQUEST(request, { params: { id: 'req-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('cancelled or completed');
    });

    it('republishes cancelled request successfully', async () => {
      // 1) request lookup
      pushResponse('requests', {
        id: 'req-1',
        user_id: 'user-123',
        status: 'cancelled',
        title: 'Fix sink',
        description: 'Leaking',
        city: 'Berlin',
        category_id: 1,
      });
      // 2) update request to open
      pushResponse('requests', {
        id: 'req-1',
        status: 'open',
        responses_count: 0,
      });
      // 3) delete old responses
      pushResponse('responses', null);
      // 4) provider notification query
      pushResponse('providers', []);

      const request = new NextRequest('http://localhost/api/requests/req-1/republish', {
        method: 'POST',
      });
      const response = await REPUBLISH_REQUEST(request, { params: { id: 'req-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
    });
  });
});
