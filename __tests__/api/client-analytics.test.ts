/**
 * Tests for GET /api/providers/analytics/clients
 * @jest-environment node
 */

import { NextRequest } from 'next/server';

// ------------------------------------------------------------------
// Mock state
// ------------------------------------------------------------------
let mockUser: any = null;
let mockProvider: any = null;
let mockBookings: Array<{ user_id: string; is_first_booking: boolean | null }> = [];

function makeChain(result: any = { data: null, error: null }) {
  const chain: any = {};
  const methods = ['select', 'eq', 'neq', 'order', 'single', 'maybeSingle', 'filter'];
  methods.forEach((m) => {
    chain[m] = jest.fn().mockReturnValue(chain);
  });
  chain.then = (resolve: any) => resolve(result);
  return chain;
}

const mockFrom = jest.fn((table: string) => {
  if (table === 'providers') {
    return makeChain({ data: mockProvider, error: null });
  }
  if (table === 'bookings') {
    return makeChain({ data: mockBookings, error: null });
  }
  return makeChain();
});

const mockGetUser = jest.fn();

jest.mock('@/lib/supabase/server', () => ({
  createServerClient: jest.fn(async () => ({
    from: mockFrom,
    auth: { getUser: mockGetUser },
  })),
}));

import { GET } from '@/app/api/providers/analytics/clients/route';

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = null;
  mockProvider = null;
  mockBookings = [];
});

// ------------------------------------------------------------------
// Auth & access
// ------------------------------------------------------------------
describe('GET /api/providers/analytics/clients — auth', () => {
  it('returns 401 when not authenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it('returns zeros when provider profile does not exist', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockProvider = null;

    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.total_clients).toBe(0);
    expect(body.repeat_rate).toBe(0);
  });
});

// ------------------------------------------------------------------
// Empty data
// ------------------------------------------------------------------
describe('GET /api/providers/analytics/clients — empty data', () => {
  it('returns zeros when no completed bookings', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockProvider = { id: 'prov-1' };
    mockBookings = [];

    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.total_clients).toBe(0);
    expect(body.new_clients).toBe(0);
    expect(body.repeat_clients).toBe(0);
    expect(body.repeat_rate).toBe(0);
    expect(body.total_bookings).toBe(0);
    expect(body.repeat_bookings).toBe(0);
  });
});

// ------------------------------------------------------------------
// Analytics calculations
// ------------------------------------------------------------------
describe('GET /api/providers/analytics/clients — calculations', () => {
  beforeEach(() => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockProvider = { id: 'prov-1' };
  });

  it('counts unique clients correctly', async () => {
    mockBookings = [
      { user_id: 'client-1', is_first_booking: true },
      { user_id: 'client-1', is_first_booking: false }, // repeat booking from same client
      { user_id: 'client-2', is_first_booking: true },
    ];

    const res = await GET();
    const body = await res.json();
    // 2 unique clients, not 3 bookings
    expect(body.total_clients).toBe(2);
    expect(body.total_bookings).toBe(3);
  });

  it('identifies new clients correctly (first booking only, no repeats)', async () => {
    mockBookings = [
      { user_id: 'client-1', is_first_booking: true },  // new: only one booking
      { user_id: 'client-2', is_first_booking: true },  // new: only one booking
      { user_id: 'client-3', is_first_booking: true },  // will also have repeat
      { user_id: 'client-3', is_first_booking: false }, // so client-3 is repeat, not new
    ];

    const res = await GET();
    const body = await res.json();
    expect(body.new_clients).toBe(2);    // client-1, client-2
    expect(body.repeat_clients).toBe(1); // client-3
  });

  it('calculates repeat_rate correctly', async () => {
    mockBookings = [
      { user_id: 'client-1', is_first_booking: true },
      { user_id: 'client-1', is_first_booking: false },
      { user_id: 'client-2', is_first_booking: true },
      { user_id: 'client-3', is_first_booking: true },
      { user_id: 'client-3', is_first_booking: false },
    ];

    const res = await GET();
    const body = await res.json();
    // 3 unique clients, 2 are repeat (client-1, client-3)
    // repeat_rate = 2/3 * 100 = 67%
    expect(body.total_clients).toBe(3);
    expect(body.repeat_clients).toBe(2);
    expect(body.repeat_rate).toBe(67);
  });

  it('counts repeat_bookings correctly', async () => {
    mockBookings = [
      { user_id: 'client-1', is_first_booking: true },
      { user_id: 'client-1', is_first_booking: false },
      { user_id: 'client-1', is_first_booking: false },
      { user_id: 'client-2', is_first_booking: true },
    ];

    const res = await GET();
    const body = await res.json();
    expect(body.total_bookings).toBe(4);
    expect(body.repeat_bookings).toBe(2); // two repeat bookings from client-1
  });

  it('handles all-new clients', async () => {
    mockBookings = [
      { user_id: 'client-1', is_first_booking: true },
      { user_id: 'client-2', is_first_booking: true },
      { user_id: 'client-3', is_first_booking: true },
    ];

    const res = await GET();
    const body = await res.json();
    expect(body.total_clients).toBe(3);
    expect(body.new_clients).toBe(3);
    expect(body.repeat_clients).toBe(0);
    expect(body.repeat_rate).toBe(0);
    expect(body.repeat_bookings).toBe(0);
  });

  it('handles all-repeat clients (100% retention)', async () => {
    mockBookings = [
      { user_id: 'client-1', is_first_booking: true },
      { user_id: 'client-1', is_first_booking: false },
      { user_id: 'client-2', is_first_booking: true },
      { user_id: 'client-2', is_first_booking: false },
    ];

    const res = await GET();
    const body = await res.json();
    expect(body.total_clients).toBe(2);
    expect(body.repeat_clients).toBe(2);
    expect(body.repeat_rate).toBe(100);
  });

  it('handles null is_first_booking (legacy bookings)', async () => {
    // Legacy bookings that haven't been classified yet should not count as new or repeat
    mockBookings = [
      { user_id: 'client-1', is_first_booking: null },
      { user_id: 'client-2', is_first_booking: true },
    ];

    const res = await GET();
    const body = await res.json();
    // client-1 has null so not counted as new or repeat
    // client-2 has first booking
    expect(body.new_clients).toBe(1);  // only client-2
    expect(body.repeat_clients).toBe(0);
    // But total_clients = 2 (both appear in bookings)
    expect(body.total_clients).toBe(2);
  });

  it('handles single client with many repeat bookings', async () => {
    mockBookings = [
      { user_id: 'client-1', is_first_booking: true },
      { user_id: 'client-1', is_first_booking: false },
      { user_id: 'client-1', is_first_booking: false },
      { user_id: 'client-1', is_first_booking: false },
      { user_id: 'client-1', is_first_booking: false },
    ];

    const res = await GET();
    const body = await res.json();
    expect(body.total_clients).toBe(1);
    expect(body.repeat_clients).toBe(1); // client-1 counted once as repeat
    expect(body.repeat_bookings).toBe(4);
    expect(body.repeat_rate).toBe(100);
  });
});

// ------------------------------------------------------------------
// Business logic unit tests
// ------------------------------------------------------------------
describe('repeat client logic', () => {
  it('first_booking detection: count === 0 means first', () => {
    const isFirstBooking = (prevCount: number) => prevCount === 0;
    expect(isFirstBooking(0)).toBe(true);
    expect(isFirstBooking(1)).toBe(false);
    expect(isFirstBooking(5)).toBe(false);
  });

  it('repeat_rate formula', () => {
    const repeatRate = (repeatClients: number, totalClients: number) =>
      totalClients > 0 ? Math.round((repeatClients / totalClients) * 100) : 0;

    expect(repeatRate(0, 0)).toBe(0);
    expect(repeatRate(1, 2)).toBe(50);
    expect(repeatRate(2, 3)).toBe(67);
    expect(repeatRate(3, 3)).toBe(100);
    expect(repeatRate(1, 4)).toBe(25);
  });
});
