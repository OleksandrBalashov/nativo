/**
 * @jest-environment node
 */

import { NextRequest } from 'next/server';

// Chainable Supabase mock builder
function createChainableMock(resolveValue: any = { data: null, error: null }) {
  const chain: any = {};
  const methods = [
    'select', 'eq', 'in', 'order', 'range', 'single', 'is', 'neq',
    'insert', 'update', 'delete', 'upsert', 'not', 'maybeSingle',
  ];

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

import { GET, POST } from '@/app/api/bookings/route';
import { PATCH, GET as GET_BY_ID } from '@/app/api/bookings/[id]/route';

describe('Bookings API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearQueues();
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-123', email: 'user@example.com' } },
    });
  });

  describe('POST /api/bookings', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest('http://localhost/api/bookings', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1', booking_date: '2099-12-01' }),
      });
      const response = await POST(request);

      expect(response.status).toBe(401);
    });

    it('requires provider_id and booking_date', async () => {
      const request = new NextRequest('http://localhost/api/bookings', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('provider_id');
      expect(data.error).toContain('booking_date');
    });

    it('requires booking_date when provider_id is given', async () => {
      const request = new NextRequest('http://localhost/api/bookings', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1' }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toContain('booking_date');
    });

    it('returns 404 when provider does not exist', async () => {
      // Provider lookup returns null
      pushResponse('providers', null, { message: 'Not found' });

      const request = new NextRequest('http://localhost/api/bookings', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'nonexistent', booking_date: '2099-12-01' }),
      });
      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toContain('Provider not found');
    });

    it('rejects booking when provider does not accept bookings', async () => {
      pushResponse('providers', {
        id: 'prov-1',
        user_id: 'other-user',
        title: 'Service',
        accepts_bookings: false,
        instant_booking: false,
      });

      const request = new NextRequest('http://localhost/api/bookings', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1', booking_date: '2099-12-01' }),
      });
      const response = await POST(request);

      expect(response.status).toBe(400);
    });

    it('prevents booking own service', async () => {
      pushResponse('providers', {
        id: 'prov-1',
        user_id: 'user-123', // same as authenticated user
        title: 'My Service',
        accepts_bookings: true,
        instant_booking: false,
      });

      const request = new NextRequest('http://localhost/api/bookings', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1', booking_date: '2099-12-01' }),
      });
      const response = await POST(request);

      expect(response.status).toBe(400);
    });

    it('rejects invalid date format', async () => {
      pushResponse('providers', {
        id: 'prov-1',
        user_id: 'other-user',
        title: 'Service',
        accepts_bookings: true,
        instant_booking: false,
      });

      const request = new NextRequest('http://localhost/api/bookings', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1', booking_date: '01-12-2099' }),
      });
      const response = await POST(request);

      expect(response.status).toBe(400);
    });

    it('rejects past booking dates', async () => {
      pushResponse('providers', {
        id: 'prov-1',
        user_id: 'other-user',
        title: 'Service',
        accepts_bookings: true,
        instant_booking: false,
      });

      const request = new NextRequest('http://localhost/api/bookings', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'prov-1', booking_date: '2020-01-01' }),
      });
      const response = await POST(request);

      expect(response.status).toBe(400);
    });

    it('returns 409 when time slot is already taken', async () => {
      // 1) provider lookup
      pushResponse('providers', {
        id: 'prov-1',
        user_id: 'other-user',
        title: 'Service',
        accepts_bookings: true,
        instant_booking: false,
      });
      // 2) availability check - available
      pushResponse('provider_availability', null);
      // 3) existing booking check - slot taken
      pushResponse('bookings', { id: 'existing-booking' });

      const request = new NextRequest('http://localhost/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          provider_id: 'prov-1',
          booking_date: '2099-12-01',
          time_slot: '10:00',
        }),
      });
      const response = await POST(request);

      expect(response.status).toBe(409);
    });

    it('creates booking successfully with pending status', async () => {
      // 1) provider lookup (no instant booking)
      pushResponse('providers', {
        id: 'prov-1',
        user_id: 'other-user',
        title: 'Service',
        accepts_bookings: true,
        instant_booking: false,
      });
      // 2) availability check - available
      pushResponse('provider_availability', null);
      // 3) existing booking check - no conflict
      pushResponse('bookings', null);
      // 4) insert booking
      pushResponse('bookings', {
        id: 'booking-new',
        provider_id: 'prov-1',
        user_id: 'user-123',
        status: 'pending',
        booking_date: '2099-12-01',
      });
      // 5) notification insert
      pushResponse('notifications', null);

      const request = new NextRequest('http://localhost/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          provider_id: 'prov-1',
          booking_date: '2099-12-01',
        }),
      });
      const response = await POST(request);

      expect(response.status).toBe(201);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.booking).toBeDefined();
    });

    it('creates booking with confirmed status for instant booking providers', async () => {
      // 1) provider lookup (instant booking enabled)
      pushResponse('providers', {
        id: 'prov-1',
        user_id: 'other-user',
        title: 'Service',
        accepts_bookings: true,
        instant_booking: true,
      });
      // 2) availability check
      pushResponse('provider_availability', null);
      // 3) existing booking check
      pushResponse('bookings', null);
      // 4) insert booking
      pushResponse('bookings', {
        id: 'booking-new',
        provider_id: 'prov-1',
        user_id: 'user-123',
        status: 'confirmed',
        booking_date: '2099-12-01',
      });
      // 5) notification insert
      pushResponse('notifications', null);

      const request = new NextRequest('http://localhost/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          provider_id: 'prov-1',
          booking_date: '2099-12-01',
        }),
      });
      const response = await POST(request);

      expect(response.status).toBe(201);
    });

    it('sends notification to provider on new booking', async () => {
      pushResponse('providers', {
        id: 'prov-1',
        user_id: 'provider-owner',
        title: 'Service',
        accepts_bookings: true,
        instant_booking: false,
      });
      pushResponse('provider_availability', null);
      pushResponse('bookings', null);
      pushResponse('bookings', {
        id: 'booking-new',
        provider_id: 'prov-1',
        user_id: 'user-123',
        status: 'pending',
        booking_date: '2099-12-01',
      });
      pushResponse('notifications', null);

      const request = new NextRequest('http://localhost/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          provider_id: 'prov-1',
          booking_date: '2099-12-01',
        }),
      });
      await POST(request);

      expect(mockSupabaseFrom).toHaveBeenCalledWith('notifications');
    });
  });

  describe('GET /api/bookings', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest('http://localhost/api/bookings');
      const response = await GET(request);

      expect(response.status).toBe(401);
    });

    it('returns bookings for client role', async () => {
      pushResponse('bookings', [
        { id: 'b-1', status: 'pending', booking_date: '2099-12-01' },
        { id: 'b-2', status: 'confirmed', booking_date: '2099-12-15' },
      ]);

      const request = new NextRequest('http://localhost/api/bookings?role=client');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toHaveProperty('bookings');
    });

    it('returns bookings for provider role', async () => {
      // 1) fetch user's providers
      pushResponse('providers', [{ id: 'prov-1' }]);
      // 2) fetch bookings for those providers
      pushResponse('bookings', [
        { id: 'b-1', provider_id: 'prov-1', status: 'pending' },
      ]);

      const request = new NextRequest('http://localhost/api/bookings?role=provider');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toHaveProperty('bookings');
    });

    it('returns empty bookings when provider has no services', async () => {
      // Provider has no services
      pushResponse('providers', []);

      const request = new NextRequest('http://localhost/api/bookings?role=provider');
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.bookings).toEqual([]);
    });

    it('filters bookings by status', async () => {
      pushResponse('bookings', [
        { id: 'b-1', status: 'confirmed', booking_date: '2099-12-01' },
      ]);

      const request = new NextRequest('http://localhost/api/bookings?role=client&status=confirmed');
      const response = await GET(request);

      expect(response.status).toBe(200);
      expect(mockSupabaseFrom).toHaveBeenCalledWith('bookings');
    });
  });

  describe('PATCH /api/bookings/[id]', () => {
    const validUUID = '550e8400-e29b-41d4-a716-446655440000';

    it('rejects invalid UUID format', async () => {
      const request = new NextRequest('http://localhost/api/bookings/invalid-id', {
        method: 'PATCH',
        body: JSON.stringify({ action: 'confirm' }),
      });
      const response = await PATCH(request, { params: Promise.resolve({ id: 'invalid-id' }) });

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toContain('Invalid booking ID');
    });

    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest(`http://localhost/api/bookings/${validUUID}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'confirm' }),
      });
      const response = await PATCH(request, { params: Promise.resolve({ id: validUUID }) });

      expect(response.status).toBe(401);
    });

    it('rejects invalid action', async () => {
      const request = new NextRequest(`http://localhost/api/bookings/${validUUID}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'invalid_action' }),
      });
      const response = await PATCH(request, { params: Promise.resolve({ id: validUUID }) });

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toContain('Invalid action');
    });

    it('returns 404 when booking does not exist', async () => {
      pushResponse('bookings', null, { message: 'Not found' });

      const request = new NextRequest(`http://localhost/api/bookings/${validUUID}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'confirm' }),
      });
      const response = await PATCH(request, { params: Promise.resolve({ id: validUUID }) });

      expect(response.status).toBe(404);
      const data = await response.json();
      expect(data.error).toContain('Booking not found');
    });

    it('denies access to unrelated users', async () => {
      pushResponse('bookings', {
        id: validUUID,
        user_id: 'other-client',
        status: 'pending',
        provider: { user_id: 'other-provider' },
        booking_date: '2099-12-01',
      });

      const request = new NextRequest(`http://localhost/api/bookings/${validUUID}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'confirm' }),
      });
      const response = await PATCH(request, { params: Promise.resolve({ id: validUUID }) });

      expect(response.status).toBe(403);
      const data = await response.json();
      expect(data.error).toContain('Access denied');
    });

    it('only allows provider to confirm a booking', async () => {
      // Booking owned by user-123 (client), provider is someone else
      pushResponse('bookings', {
        id: validUUID,
        user_id: 'user-123', // user-123 is the client
        status: 'pending',
        provider: { user_id: 'some-provider' },
        booking_date: '2099-12-01',
      });

      const request = new NextRequest(`http://localhost/api/bookings/${validUUID}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'confirm' }),
      });
      const response = await PATCH(request, { params: Promise.resolve({ id: validUUID }) });

      expect(response.status).toBe(403);
      const data = await response.json();
      expect(data.error).toContain('Only provider can confirm');
    });

    it('only confirms pending bookings', async () => {
      // user-123 is the provider
      pushResponse('bookings', {
        id: validUUID,
        user_id: 'some-client',
        status: 'confirmed', // already confirmed
        provider: { user_id: 'user-123' },
        booking_date: '2099-12-01',
      });

      const request = new NextRequest(`http://localhost/api/bookings/${validUUID}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'confirm' }),
      });
      const response = await PATCH(request, { params: Promise.resolve({ id: validUUID }) });

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toContain('pending');
    });

    it('cannot cancel already cancelled or completed bookings', async () => {
      pushResponse('bookings', {
        id: validUUID,
        user_id: 'user-123',
        status: 'cancelled',
        provider: { user_id: 'some-provider' },
        booking_date: '2099-12-01',
      });

      const request = new NextRequest(`http://localhost/api/bookings/${validUUID}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'cancel' }),
      });
      const response = await PATCH(request, { params: Promise.resolve({ id: validUUID }) });

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toContain('Cannot cancel');
    });

    it('only allows provider to complete a booking', async () => {
      // user-123 is the client, not the provider
      pushResponse('bookings', {
        id: validUUID,
        user_id: 'user-123',
        status: 'confirmed',
        provider: { user_id: 'some-provider' },
        booking_date: '2099-12-01',
      });

      const request = new NextRequest(`http://localhost/api/bookings/${validUUID}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'complete' }),
      });
      const response = await PATCH(request, { params: Promise.resolve({ id: validUUID }) });

      expect(response.status).toBe(403);
      const data = await response.json();
      expect(data.error).toContain('Only provider can complete');
    });

    it('only completes confirmed bookings', async () => {
      // user-123 is the provider
      pushResponse('bookings', {
        id: validUUID,
        user_id: 'some-client',
        status: 'pending', // not confirmed
        provider: { user_id: 'user-123' },
        booking_date: '2099-12-01',
      });

      const request = new NextRequest(`http://localhost/api/bookings/${validUUID}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'complete' }),
      });
      const response = await PATCH(request, { params: Promise.resolve({ id: validUUID }) });

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toContain('confirmed');
    });
  });

  describe('GET /api/bookings/[id]', () => {
    const validUUID = '550e8400-e29b-41d4-a716-446655440000';

    it('rejects invalid UUID format', async () => {
      const request = new NextRequest('http://localhost/api/bookings/not-a-uuid');
      const response = await GET_BY_ID(request, { params: Promise.resolve({ id: 'not-a-uuid' }) });

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toContain('Invalid booking ID');
    });

    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest(`http://localhost/api/bookings/${validUUID}`);
      const response = await GET_BY_ID(request, { params: Promise.resolve({ id: validUUID }) });

      expect(response.status).toBe(401);
    });

    it('returns 404 when booking is not found', async () => {
      pushResponse('bookings', null, { message: 'Not found' });

      const request = new NextRequest(`http://localhost/api/bookings/${validUUID}`);
      const response = await GET_BY_ID(request, { params: Promise.resolve({ id: validUUID }) });

      expect(response.status).toBe(404);
      const data = await response.json();
      expect(data.error).toContain('Booking not found');
    });

    it('denies access to unrelated users', async () => {
      pushResponse('bookings', {
        id: validUUID,
        user_id: 'other-client',
        provider: { user_id: 'other-provider' },
      });

      const request = new NextRequest(`http://localhost/api/bookings/${validUUID}`);
      const response = await GET_BY_ID(request, { params: Promise.resolve({ id: validUUID }) });

      expect(response.status).toBe(403);
      const data = await response.json();
      expect(data.error).toContain('Access denied');
    });

    it('returns booking details for the client', async () => {
      pushResponse('bookings', {
        id: validUUID,
        user_id: 'user-123',
        status: 'confirmed',
        provider: { user_id: 'some-provider', title: 'Service' },
      });

      const request = new NextRequest(`http://localhost/api/bookings/${validUUID}`);
      const response = await GET_BY_ID(request, { params: Promise.resolve({ id: validUUID }) });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data).toHaveProperty('booking');
    });

    it('returns booking details for the provider', async () => {
      pushResponse('bookings', {
        id: validUUID,
        user_id: 'some-client',
        status: 'pending',
        provider: { user_id: 'user-123', title: 'My Service' },
      });

      const request = new NextRequest(`http://localhost/api/bookings/${validUUID}`);
      const response = await GET_BY_ID(request, { params: Promise.resolve({ id: validUUID }) });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.booking).toBeDefined();
    });
  });
});
