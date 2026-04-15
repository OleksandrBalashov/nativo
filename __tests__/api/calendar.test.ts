/**
 * Tests for Google Calendar API routes
 * @jest-environment node
 */

import { NextRequest } from 'next/server';

// ------------------------------------------------------------------
// Mock state
// ------------------------------------------------------------------
let mockUser: any = null;
let mockUserRecord: any = null;
let mockBusySlotsCount: number = 0;

const mockFrom = jest.fn((table: string) => {
  const chain: any = {};
  const methods = ['select', 'eq', 'neq', 'not', 'update', 'upsert', 'delete', 'single', 'maybeSingle', 'filter', 'order'];
  methods.forEach((m) => {
    chain[m] = jest.fn().mockReturnValue(chain);
  });

  if (table === 'users') {
    chain.then = (resolve: any) => resolve({ data: mockUserRecord, error: null });
    chain.single = jest.fn().mockResolvedValue({ data: mockUserRecord, error: null });
  } else if (table === 'provider_busy_slots') {
    chain.then = (resolve: any) => resolve({ data: null, error: null, count: mockBusySlotsCount });
    chain.select = jest.fn().mockReturnValue({
      ...chain,
      eq: jest.fn().mockResolvedValue({ count: mockBusySlotsCount, error: null }),
    });
    chain.upsert = jest.fn().mockResolvedValue({ error: null });
    chain.delete = jest.fn().mockReturnValue({
      eq: jest.fn().mockReturnValue({
        not: jest.fn().mockReturnValue({
          not: jest.fn().mockResolvedValue({ error: null }),
        }),
      }),
    });
  }
  return chain;
});

const mockGetUser = jest.fn();

jest.mock('@/lib/supabase/server', () => ({
  createServerClient: jest.fn(async () => ({
    from: mockFrom,
    auth: { getUser: mockGetUser },
  })),
}));

// ------------------------------------------------------------------
// Fetch mock (for Google APIs)
// ------------------------------------------------------------------
const originalFetch = global.fetch;

let mockFetchImpl: jest.Mock = jest.fn();

beforeAll(() => {
  global.fetch = mockFetchImpl;
});
afterAll(() => {
  global.fetch = originalFetch;
});

import { GET as syncGET, POST as syncPOST } from '@/app/api/calendar/sync/route';
import { GET as authGET } from '@/app/api/calendar/auth/route';
import { GET as callbackGET } from '@/app/api/calendar/callback/route';

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = null;
  mockUserRecord = null;
  mockBusySlotsCount = 0;
  mockFetchImpl.mockReset();
  process.env.GOOGLE_CLIENT_ID = 'test-client-id';
  process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret';
  process.env.NEXT_PUBLIC_APP_URL = 'https://nativo.eu';
});

// ------------------------------------------------------------------
// Auth route
// ------------------------------------------------------------------
describe('GET /api/calendar/auth', () => {
  it('returns 401 when not authenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    const res = await authGET();
    expect(res.status).toBe(401);
  });

  it('redirects to Google OAuth when authenticated', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });

    const res = await authGET();
    // Should be a redirect (302 or 307)
    expect([301, 302, 307, 308]).toContain(res.status);
    const location = res.headers.get('location');
    expect(location).toContain('accounts.google.com');
    expect(location).toContain('oauth2');
    expect(location).toContain('test-client-id');
  });

  it('includes offline access_type and consent prompt in redirect', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });

    const res = await authGET();
    const location = res.headers.get('location') ?? '';
    expect(location).toContain('access_type=offline');
    expect(location).toContain('prompt=consent');
  });

  it('encodes userId in state param as base64', async () => {
    mockUser = { id: 'user-abc' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });

    const res = await authGET();
    const location = res.headers.get('location') ?? '';
    const url = new URL(location);
    const state = url.searchParams.get('state');
    expect(state).toBeTruthy();
    const decoded = Buffer.from(state!, 'base64').toString('utf-8');
    expect(decoded).toBe('user-abc');
  });
});

// ------------------------------------------------------------------
// Callback route
// ------------------------------------------------------------------
describe('GET /api/calendar/callback', () => {
  function makeCallbackRequest(params: Record<string, string>) {
    const url = new URL('https://nativo.eu/api/calendar/callback');
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
    return new NextRequest(url.toString());
  }

  it('redirects with calendar_error when error param present', async () => {
    const req = makeCallbackRequest({ error: 'access_denied' });
    const res = await callbackGET(req);
    expect([301, 302, 307, 308]).toContain(res.status);
    const location = res.headers.get('location') ?? '';
    expect(location).toContain('calendar_error=access_denied');
  });

  it('redirects with missing_code when code absent', async () => {
    const state = Buffer.from('user-1').toString('base64');
    const req = makeCallbackRequest({ state });
    const res = await callbackGET(req);
    expect([301, 302, 307, 308]).toContain(res.status);
    const location = res.headers.get('location') ?? '';
    expect(location).toContain('calendar_error=missing_code');
  });

  it('redirects with token_exchange error when token fetch fails', async () => {
    const state = Buffer.from('user-1').toString('base64');
    const req = makeCallbackRequest({ code: 'auth-code', state });

    mockFetchImpl.mockResolvedValueOnce({
      ok: false,
      text: async () => 'invalid_grant',
    });

    const res = await callbackGET(req);
    expect([301, 302, 307, 308]).toContain(res.status);
    const location = res.headers.get('location') ?? '';
    expect(location).toContain('calendar_error=token_exchange');
  });

  it('stores tokens and redirects to calendar_connected on success', async () => {
    const state = Buffer.from('user-1').toString('base64');
    const req = makeCallbackRequest({ code: 'valid-code', state });

    // Mock token exchange success
    mockFetchImpl.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        access_token: 'acc-token',
        refresh_token: 'ref-token',
        expires_in: 3600,
      }),
    });

    mockUserRecord = { id: 'user-1' };

    const res = await callbackGET(req);
    expect([301, 302, 307, 308]).toContain(res.status);
    const location = res.headers.get('location') ?? '';
    expect(location).toContain('calendar_connected=1');
  });
});

// ------------------------------------------------------------------
// Sync GET — status endpoint
// ------------------------------------------------------------------
describe('GET /api/calendar/sync', () => {
  it('returns 401 when not authenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    const res = await syncGET();
    expect(res.status).toBe(401);
  });

  it('returns connected=false when calendar not connected', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockUserRecord = { google_calendar_connected: false, google_calendar_token_expiry: null };

    const res = await syncGET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.connected).toBe(false);
  });

  it('returns connected=true with busy_slots_count', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockUserRecord = { google_calendar_connected: true, google_calendar_token_expiry: null };
    mockBusySlotsCount = 5;

    const res = await syncGET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.connected).toBe(true);
  });
});

// ------------------------------------------------------------------
// Sync POST — sync calendar events
// ------------------------------------------------------------------
describe('POST /api/calendar/sync', () => {
  it('returns 401 when not authenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    const res = await syncPOST();
    expect(res.status).toBe(401);
  });

  it('returns 400 when calendar not connected', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    mockUserRecord = {
      google_calendar_connected: false,
      google_calendar_token: null,
      google_calendar_refresh_token: null,
      google_calendar_token_expiry: null,
    };

    const res = await syncPOST();
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain('not connected');
  });

  it('returns synced count when Google Calendar events returned', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });

    const futureExpiry = new Date(Date.now() + 3600 * 1000).toISOString();
    mockUserRecord = {
      google_calendar_connected: true,
      google_calendar_token: 'valid-token',
      google_calendar_refresh_token: 'ref-token',
      google_calendar_token_expiry: futureExpiry,
    };

    // Mock Google Calendar API response
    mockFetchImpl.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        items: [
          {
            id: 'evt-1',
            summary: 'Meeting',
            start: { dateTime: '2026-02-20T10:00:00Z' },
            end: { dateTime: '2026-02-20T11:00:00Z' },
            status: 'confirmed',
          },
          {
            id: 'evt-2',
            summary: 'Lunch',
            start: { dateTime: '2026-02-20T12:00:00Z' },
            end: { dateTime: '2026-02-20T13:00:00Z' },
            status: 'confirmed',
          },
        ],
      }),
    });

    const res = await syncPOST();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.synced).toBe(2);
  });

  it('filters out cancelled events', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });

    const futureExpiry = new Date(Date.now() + 3600 * 1000).toISOString();
    mockUserRecord = {
      google_calendar_connected: true,
      google_calendar_token: 'valid-token',
      google_calendar_refresh_token: 'ref-token',
      google_calendar_token_expiry: futureExpiry,
    };

    mockFetchImpl.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        items: [
          {
            id: 'evt-1',
            summary: 'Meeting',
            start: { dateTime: '2026-02-20T10:00:00Z' },
            end: { dateTime: '2026-02-20T11:00:00Z' },
            status: 'confirmed',
          },
          {
            id: 'evt-2',
            summary: 'Cancelled event',
            start: { dateTime: '2026-02-21T10:00:00Z' },
            end: { dateTime: '2026-02-21T11:00:00Z' },
            status: 'cancelled',
          },
        ],
      }),
    });

    const res = await syncPOST();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.synced).toBe(1); // only the confirmed event
  });

  it('returns synced=0 when no events in calendar', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });

    const futureExpiry = new Date(Date.now() + 3600 * 1000).toISOString();
    mockUserRecord = {
      google_calendar_connected: true,
      google_calendar_token: 'valid-token',
      google_calendar_refresh_token: 'ref-token',
      google_calendar_token_expiry: futureExpiry,
    };

    mockFetchImpl.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ items: [] }),
    });

    const res = await syncPOST();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.synced).toBe(0);
  });

  it('refreshes expired token before syncing', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });

    // Expired token (in the past)
    const pastExpiry = new Date(Date.now() - 60 * 1000).toISOString();
    mockUserRecord = {
      google_calendar_connected: true,
      google_calendar_token: 'expired-token',
      google_calendar_refresh_token: 'ref-token',
      google_calendar_token_expiry: pastExpiry,
    };

    // First fetch: token refresh
    mockFetchImpl.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ access_token: 'new-token' }),
    });
    // Second fetch: calendar events
    mockFetchImpl.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ items: [] }),
    });

    const res = await syncPOST();
    expect(res.status).toBe(200);
    // Should have called fetch twice: once for refresh, once for calendar
    expect(mockFetchImpl).toHaveBeenCalledTimes(2);
  });

  it('returns 400 when token refresh fails', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });

    const pastExpiry = new Date(Date.now() - 60 * 1000).toISOString();
    mockUserRecord = {
      google_calendar_connected: true,
      google_calendar_token: 'expired-token',
      google_calendar_refresh_token: 'ref-token',
      google_calendar_token_expiry: pastExpiry,
    };

    // Token refresh fails
    mockFetchImpl.mockResolvedValueOnce({ ok: false });

    const res = await syncPOST();
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain('refresh');
  });

  it('returns 400 when no refresh token and token is expired', async () => {
    mockUser = { id: 'user-1' };
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });

    const pastExpiry = new Date(Date.now() - 60 * 1000).toISOString();
    mockUserRecord = {
      google_calendar_connected: true,
      google_calendar_token: 'expired-token',
      google_calendar_refresh_token: null,
      google_calendar_token_expiry: pastExpiry,
    };

    const res = await syncPOST();
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain('refresh token');
  });
});

// ------------------------------------------------------------------
// Business logic unit tests
// ------------------------------------------------------------------
describe('Google Calendar integration — business logic', () => {
  it('base64 state encoding roundtrip', () => {
    const userId = 'user-abc-123';
    const encoded = Buffer.from(userId).toString('base64');
    const decoded = Buffer.from(encoded, 'base64').toString('utf-8');
    expect(decoded).toBe(userId);
  });

  it('token expiry check: expired if within 60s', () => {
    const isExpired = (expiryMs: number) => expiryMs - Date.now() < 60_000;
    expect(isExpired(Date.now() - 1000)).toBe(true);  // 1s ago → expired
    expect(isExpired(Date.now() + 30_000)).toBe(true);  // 30s left → treat as expired
    expect(isExpired(Date.now() + 120_000)).toBe(false); // 2min left → valid
  });

  it('event duration calculation: defaults to 1 hour', () => {
    const rawDuration: number | undefined = undefined;
    const durationHours = rawDuration ?? 1;
    const durationMs = durationHours * 60 * 60 * 1000;
    expect(durationMs).toBe(3_600_000);
  });
});
