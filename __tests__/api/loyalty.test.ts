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
let mockLoyalty: any = null;
let mockTransactions: any[] = [];

const mockSupabaseFrom = jest.fn((table: string) => {
  if (table === 'loyalty_points') {
    if (mockLoyalty) {
      return createChainableMock({ data: mockLoyalty, error: null });
    }
    // Auto-create with welcome bonus
    return createChainableMock({
      data: { points: 200, lifetime_points: 200, tier: 'bronze', tier_discount_pct: 0 },
      error: null,
    });
  }
  if (table === 'loyalty_transactions') {
    return createChainableMock({ data: mockTransactions, error: null });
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

import { GET } from '@/app/api/loyalty/route';

describe('Loyalty API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthUser = { id: 'user-123', email: 'user@example.com' };
    mockLoyalty = null;
    mockTransactions = [];
    mockGetUser.mockResolvedValue({ data: { user: mockAuthUser } });
  });

  describe('GET /api/loyalty', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const response = await GET();

      expect(response.status).toBe(401);
      const data = await response.json();
      expect(data.error).toBe('Unauthorized');
    });

    it('returns loyalty data for bronze tier', async () => {
      mockLoyalty = {
        points: 150,
        lifetime_points: 300,
        tier: 'bronze',
        tier_discount_pct: 0,
      };
      mockTransactions = [
        { id: 1, points: 200, type: 'welcome_earn', description: 'Welcome bonus', created_at: '2024-01-01' },
        { id: 2, points: 100, type: 'booking_earn', description: 'Booking #123', created_at: '2024-01-15' },
      ];

      const response = await GET();

      expect(response.status).toBe(200);
      const data = await response.json();

      expect(data.loyalty.points).toBe(150);
      expect(data.loyalty.tier).toBe('bronze');
      expect(data.transactions).toHaveLength(2);
      expect(data.tierInfo.current).toBe('bronze');
      expect(data.tierInfo.nextTier).toBe('silver');
      expect(data.tierInfo.pointsToNext).toBe(200); // 500 - 300
      expect(data.tierInfo.nextThreshold).toBe(500);
    });

    it('creates welcome bonus for new user', async () => {
      // No existing loyalty data — auto-create
      mockLoyalty = null;

      const response = await GET();

      expect(response.status).toBe(200);
      const data = await response.json();

      expect(data.loyalty.points).toBe(200);
      expect(data.loyalty.tier).toBe('bronze');
    });

    it('returns correct tier info for silver tier', async () => {
      mockLoyalty = {
        points: 800,
        lifetime_points: 1200,
        tier: 'silver',
        tier_discount_pct: 3,
      };

      const response = await GET();

      expect(response.status).toBe(200);
      const data = await response.json();

      expect(data.tierInfo.current).toBe('silver');
      expect(data.tierInfo.nextTier).toBe('gold');
      expect(data.tierInfo.pointsToNext).toBe(800); // 2000 - 1200
      expect(data.tierInfo.nextThreshold).toBe(2000);
      expect(data.tierInfo.discount).toBe(3);
    });

    it('handles platinum tier with no next tier', async () => {
      mockLoyalty = {
        points: 3000,
        lifetime_points: 8000,
        tier: 'platinum',
        tier_discount_pct: 10,
      };

      const response = await GET();

      expect(response.status).toBe(200);
      const data = await response.json();

      expect(data.tierInfo.current).toBe('platinum');
      expect(data.tierInfo.nextTier).toBeNull();
      expect(data.tierInfo.pointsToNext).toBe(0);
      expect(data.tierInfo.nextThreshold).toBeNull();
    });

    it('returns empty transactions for new user', async () => {
      mockLoyalty = {
        points: 200,
        lifetime_points: 200,
        tier: 'bronze',
        tier_discount_pct: 0,
      };
      mockTransactions = [];

      const response = await GET();

      expect(response.status).toBe(200);
      const data = await response.json();

      expect(data.transactions).toHaveLength(0);
    });
  });
});
