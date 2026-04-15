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
let mockProvider: any = null;
let mockGamification: any = null;
let mockEarnedAchievements: any[] = [];
let mockAllAchievements: any[] = [];

const mockSupabaseFrom = jest.fn((table: string) => {
  if (table === 'providers') {
    return createChainableMock({ data: mockProvider, error: null });
  }
  if (table === 'provider_gamification') {
    if (mockGamification) {
      return createChainableMock({ data: mockGamification, error: null });
    }
    // Return mock that creates new record
    return createChainableMock({
      data: {
        level: 'newcomer', xp: 0,
        response_streak: 0, best_response_streak: 0,
        orders_completed: 0, orders_this_month: 0,
        five_star_reviews: 0, repeat_clients: 0,
        monthly_quest_target: 5, monthly_quest_progress: 0,
      },
      error: null,
    });
  }
  if (table === 'provider_achievements') {
    return createChainableMock({ data: mockEarnedAchievements, error: null });
  }
  if (table === 'achievements') {
    return createChainableMock({ data: mockAllAchievements, error: null });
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

import { GET } from '@/app/api/gamification/route';

describe('Gamification API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthUser = { id: 'user-123', email: 'user@example.com' };
    mockProvider = { id: 'provider-456' };
    mockGamification = null;
    mockEarnedAchievements = [];
    mockAllAchievements = [];
    mockGetUser.mockResolvedValue({ data: { user: mockAuthUser } });
  });

  describe('GET /api/gamification', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const response = await GET();

      expect(response.status).toBe(401);
      const data = await response.json();
      expect(data.error).toBe('Unauthorized');
    });

    it('returns 404 if user is not a provider', async () => {
      mockProvider = null;

      const response = await GET();

      expect(response.status).toBe(404);
      const data = await response.json();
      expect(data.error).toBe('Not a provider');
    });

    it('returns gamification data for existing provider', async () => {
      mockGamification = {
        level: 'rising',
        xp: 350,
        response_streak: 5,
        best_response_streak: 8,
        orders_completed: 12,
        orders_this_month: 3,
        five_star_reviews: 7,
        repeat_clients: 2,
        monthly_quest_target: 5,
        monthly_quest_progress: 3,
      };
      mockEarnedAchievements = [
        { achievement_id: 1, earned_at: '2024-01-01', achievements: { slug: 'first-order', icon: '🎯', category: 'milestone', xp_reward: 50 } },
      ];
      mockAllAchievements = [
        { id: 1, slug: 'first-order', icon: '🎯', category: 'milestone', xp_reward: 50, sort_order: 1 },
        { id: 2, slug: 'five-star-streak', icon: '⭐', category: 'quality', xp_reward: 100, sort_order: 2 },
      ];

      const response = await GET();

      expect(response.status).toBe(200);
      const data = await response.json();

      expect(data.gamification.level).toBe('rising');
      expect(data.gamification.xp).toBe(350);
      expect(data.gamification.response_streak).toBe(5);
      expect(data.achievements.earned).toHaveLength(1);
      expect(data.achievements.all).toHaveLength(2);
      expect(data.levelInfo.current).toBe('rising');
      expect(data.levelInfo.nextLevel).toBe('master');
      expect(data.levelInfo.xpForNext).toBe(250); // 600 - 350
      expect(data.levelInfo.nextThreshold).toBe(600);
    });

    it('creates default gamification for new provider', async () => {
      // No existing gamification data
      mockGamification = null;

      const response = await GET();

      expect(response.status).toBe(200);
      const data = await response.json();

      expect(data.gamification.level).toBe('newcomer');
      expect(data.gamification.xp).toBe(0);
      expect(data.levelInfo.current).toBe('newcomer');
      expect(data.levelInfo.nextLevel).toBe('rising');
      expect(data.levelInfo.xpForNext).toBe(200);
    });

    it('handles legend level with no next level', async () => {
      mockGamification = {
        level: 'legend',
        xp: 5000,
        response_streak: 50,
        best_response_streak: 50,
        orders_completed: 200,
        orders_this_month: 15,
        five_star_reviews: 100,
        repeat_clients: 30,
        monthly_quest_target: 5,
        monthly_quest_progress: 5,
      };

      const response = await GET();

      expect(response.status).toBe(200);
      const data = await response.json();

      expect(data.levelInfo.current).toBe('legend');
      expect(data.levelInfo.nextLevel).toBeNull();
      expect(data.levelInfo.xpForNext).toBe(0);
      expect(data.levelInfo.nextThreshold).toBeNull();
    });

    it('returns empty achievements when none earned', async () => {
      mockGamification = {
        level: 'newcomer', xp: 0,
        response_streak: 0, best_response_streak: 0,
        orders_completed: 0, orders_this_month: 0,
        five_star_reviews: 0, repeat_clients: 0,
        monthly_quest_target: 5, monthly_quest_progress: 0,
      };

      const response = await GET();

      expect(response.status).toBe(200);
      const data = await response.json();

      expect(data.achievements.earned).toHaveLength(0);
    });
  });
});
