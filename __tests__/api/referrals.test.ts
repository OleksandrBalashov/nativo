/**
 * @jest-environment node
 */

import { NextRequest } from 'next/server';

// Chainable Supabase mock builder
function createChainableMock(resolveValue: any = { data: null, error: null }) {
  const chain: any = {};
  const methods = ['select', 'eq', 'in', 'order', 'range', 'single', 'is', 'neq',
    'insert', 'update', 'delete', 'upsert', 'limit', 'not'];

  methods.forEach((method) => {
    chain[method] = jest.fn().mockReturnValue(chain);
  });

  chain.then = (resolve: any) => resolve(resolveValue);
  return chain;
}

// Mock state
let mockAuthUser: any = null;
let mockRefCode: any = null;
let mockReferrals: any[] = [];
let mockCredits: any = null;
let mockExistingRef: any = undefined;
let mockLookupCode: any = '_unset';

const mockSupabaseFrom = jest.fn((table: string) => {
  if (table === 'referral_codes') {
    if (mockLookupCode !== '_unset') {
      return createChainableMock({ data: mockLookupCode, error: null });
    }
    if (mockRefCode) {
      return createChainableMock({ data: mockRefCode, error: null });
    }
    // Create new code
    return createChainableMock({
      data: { code: 'NTV-TEST01', user_id: mockAuthUser?.id },
      error: null,
    });
  }
  if (table === 'referrals') {
    if (mockExistingRef !== undefined) {
      return createChainableMock({ data: mockExistingRef, error: null });
    }
    return createChainableMock({ data: mockReferrals, error: null });
  }
  if (table === 'user_credits') {
    return createChainableMock({ data: mockCredits, error: null });
  }
  if (table === 'users') {
    return createChainableMock({ data: null, error: null });
  }
  return createChainableMock();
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

import { GET, POST } from '@/app/api/referrals/route';

describe('Referrals API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthUser = { id: 'user-123', email: 'user@example.com' };
    mockRefCode = null;
    mockReferrals = [];
    mockCredits = null;
    mockExistingRef = undefined;
    mockLookupCode = '_unset';
    mockGetUser.mockResolvedValue({ data: { user: mockAuthUser } });
  });

  describe('GET /api/referrals', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const response = await GET();

      expect(response.status).toBe(401);
      const data = await response.json();
      expect(data.error).toBe('Unauthorized');
    });

    it('returns referral data with existing code', async () => {
      mockRefCode = { code: 'NTV-ABC123', user_id: 'user-123' };
      mockReferrals = [
        { id: 1, status: 'rewarded', referrer_bonus: 5, created_at: '2024-01-01' },
        { id: 2, status: 'qualified', referrer_bonus: 5, created_at: '2024-01-15' },
        { id: 3, status: 'pending', referrer_bonus: 5, created_at: '2024-02-01' },
      ];
      mockCredits = { balance: 10, total_earned: 15 };

      const response = await GET();

      expect(response.status).toBe(200);
      const data = await response.json();

      expect(data.code).toBe('NTV-ABC123');
      expect(data.stats.total).toBe(3);
      expect(data.stats.qualified).toBe(2); // rewarded + qualified
      expect(data.stats.earned).toBe(5); // only rewarded
      expect(data.credits.balance).toBe(10);
      expect(data.referrals).toHaveLength(3);
    });

    it('creates new referral code for user without one', async () => {
      mockRefCode = null;

      const response = await GET();

      expect(response.status).toBe(200);
      const data = await response.json();

      expect(data.code).toBeTruthy();
    });

    it('returns zero stats when no referrals', async () => {
      mockRefCode = { code: 'NTV-NEW001', user_id: 'user-123' };
      mockReferrals = [];
      mockCredits = { balance: 0, total_earned: 0 };

      const response = await GET();

      expect(response.status).toBe(200);
      const data = await response.json();

      expect(data.stats.total).toBe(0);
      expect(data.stats.qualified).toBe(0);
      expect(data.stats.earned).toBe(0);
    });
  });

  describe('POST /api/referrals', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest('http://localhost/api/referrals', {
        method: 'POST',
        body: JSON.stringify({ code: 'NTV-ABC123' }),
      });

      const response = await POST(request);

      expect(response.status).toBe(401);
    });

    it('requires a code', async () => {
      const request = new NextRequest('http://localhost/api/referrals', {
        method: 'POST',
        body: JSON.stringify({}),
      });

      const response = await POST(request);

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toContain('required');
    });

    it('rejects invalid code types', async () => {
      const request = new NextRequest('http://localhost/api/referrals', {
        method: 'POST',
        body: JSON.stringify({ code: 12345 }),
      });

      const response = await POST(request);

      expect(response.status).toBe(400);
    });

    it('prevents self-referral', async () => {
      mockExistingRef = null; // query returns null = no existing referral
      mockLookupCode = {
        id: 'code-1',
        user_id: 'user-123', // same as authenticated user
        code: 'NTV-OWN',
        is_active: true,
        bonus_amount: 5,
        uses_count: 0,
        max_uses: null,
      };

      const request = new NextRequest('http://localhost/api/referrals', {
        method: 'POST',
        body: JSON.stringify({ code: 'NTV-OWN' }),
      });

      const response = await POST(request);

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toContain('Cannot use your own code');
    });

    it('rejects invalid/expired code', async () => {
      mockExistingRef = null; // no existing referral
      mockLookupCode = null;  // code not found

      const request = new NextRequest('http://localhost/api/referrals', {
        method: 'POST',
        body: JSON.stringify({ code: 'NTV-FAKE' }),
      });

      const response = await POST(request);

      expect(response.status).toBe(404);
      const data = await response.json();
      expect(data.error).toContain('Invalid');
    });
  });
});
