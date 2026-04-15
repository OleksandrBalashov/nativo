/**
 * @jest-environment node
 */

jest.mock('stripe', () => {
  return jest.fn().mockImplementation(() => ({
    customers: { create: jest.fn(), retrieve: jest.fn() },
    subscriptions: { create: jest.fn(), retrieve: jest.fn() },
    checkout: { sessions: { create: jest.fn() } },
  }));
});

describe('Stripe configuration', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    jest.resetModules();
    process.env.STRIPE_SECRET_KEY = 'sk_test_123';
    process.env.STRIPE_PRO_PRICE_ID = 'price_pro_123';
    process.env.STRIPE_BUSINESS_PRICE_ID = 'price_biz_456';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe('PLAN_FEATURES', () => {
    it('defines free, pro, and business plans', () => {
      const { PLAN_FEATURES } = require('@/lib/stripe');
      expect(PLAN_FEATURES.free).toBeDefined();
      expect(PLAN_FEATURES.pro).toBeDefined();
      expect(PLAN_FEATURES.business).toBeDefined();
    });

    describe('free plan', () => {
      it('limits responses to 5 per month', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.free.responses_per_month).toBe(5);
      });

      it('limits portfolio photos to 5', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.free.portfolio_photos).toBe(5);
      });

      it('limits service cities to 1', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.free.service_cities).toBe(1);
      });

      it('provides basic analytics', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.free.analytics).toBe('basic');
      });

      it('has no badge', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.free.badge).toBeNull();
      });

      it('does not include video', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.free.video).toBe(false);
      });

      it('does not include templates', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.free.templates).toBe(false);
      });

      it('does not include search priority', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.free.search_priority).toBe(false);
      });
    });

    describe('pro plan', () => {
      it('has unlimited responses', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.pro.responses_per_month).toBe(-1);
      });

      it('allows 20 portfolio photos', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.pro.portfolio_photos).toBe(20);
      });

      it('allows 3 service cities', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.pro.service_cities).toBe(3);
      });

      it('provides advanced analytics', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.pro.analytics).toBe('advanced');
      });

      it('has pro badge', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.pro.badge).toBe('pro');
      });

      it('includes video support', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.pro.video).toBe(true);
      });

      it('includes templates', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.pro.templates).toBe(true);
      });

      it('does not include search priority', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.pro.search_priority).toBe(false);
      });
    });

    describe('business plan', () => {
      it('has unlimited responses', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.business.responses_per_month).toBe(-1);
      });

      it('has unlimited portfolio photos', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.business.portfolio_photos).toBe(-1);
      });

      it('has unlimited service cities (whole country)', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.business.service_cities).toBe(-1);
      });

      it('provides full analytics', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.business.analytics).toBe('full');
      });

      it('has business badge', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.business.badge).toBe('business');
      });

      it('includes video support', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.business.video).toBe(true);
      });

      it('includes templates', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.business.templates).toBe(true);
      });

      it('includes search priority', () => {
        const { PLAN_FEATURES } = require('@/lib/stripe');
        expect(PLAN_FEATURES.business.search_priority).toBe(true);
      });
    });
  });

  describe('plan comparison', () => {
    it('pro has more photos than free', () => {
      const { PLAN_FEATURES } = require('@/lib/stripe');
      expect(PLAN_FEATURES.pro.portfolio_photos).toBeGreaterThan(
        PLAN_FEATURES.free.portfolio_photos
      );
    });

    it('pro has more service cities than free', () => {
      const { PLAN_FEATURES } = require('@/lib/stripe');
      expect(PLAN_FEATURES.pro.service_cities).toBeGreaterThan(
        PLAN_FEATURES.free.service_cities
      );
    });

    it('business has search priority while pro does not', () => {
      const { PLAN_FEATURES } = require('@/lib/stripe');
      expect(PLAN_FEATURES.business.search_priority).toBe(true);
      expect(PLAN_FEATURES.pro.search_priority).toBe(false);
    });

    it('all paid plans have unlimited responses', () => {
      const { PLAN_FEATURES } = require('@/lib/stripe');
      expect(PLAN_FEATURES.pro.responses_per_month).toBe(-1);
      expect(PLAN_FEATURES.business.responses_per_month).toBe(-1);
    });

    it('badges are distinct per plan', () => {
      const { PLAN_FEATURES } = require('@/lib/stripe');
      const badges = [
        PLAN_FEATURES.free.badge,
        PLAN_FEATURES.pro.badge,
        PLAN_FEATURES.business.badge,
      ];
      const uniqueBadges = new Set(badges);
      expect(uniqueBadges.size).toBe(3); // null, 'pro', 'business'
    });
  });

  describe('PLAN_PRICES', () => {
    it('has pro and business price IDs', () => {
      const { PLAN_PRICES } = require('@/lib/stripe');
      expect(PLAN_PRICES.pro).toBeDefined();
      expect(PLAN_PRICES.business).toBeDefined();
    });

    it('reads pro price from environment', () => {
      jest.resetModules();
      process.env.STRIPE_PRO_PRICE_ID = 'price_test_pro';

      const { PLAN_PRICES } = require('@/lib/stripe');
      expect(PLAN_PRICES.pro).toBe('price_test_pro');
    });

    it('reads business price from environment', () => {
      jest.resetModules();
      process.env.STRIPE_BUSINESS_PRICE_ID = 'price_test_biz';

      const { PLAN_PRICES } = require('@/lib/stripe');
      expect(PLAN_PRICES.business).toBe('price_test_biz');
    });

    it('defaults to empty string when env not set', () => {
      jest.resetModules();
      delete process.env.STRIPE_PRO_PRICE_ID;
      delete process.env.STRIPE_BUSINESS_PRICE_ID;

      const { PLAN_PRICES } = require('@/lib/stripe');
      expect(PLAN_PRICES.pro).toBe('');
      expect(PLAN_PRICES.business).toBe('');
    });
  });

  describe('getStripe', () => {
    it('throws when STRIPE_SECRET_KEY is not set', () => {
      jest.resetModules();
      delete process.env.STRIPE_SECRET_KEY;

      const { getStripe } = require('@/lib/stripe');
      expect(() => getStripe()).toThrow('STRIPE_SECRET_KEY is not set');
    });

    it('returns Stripe instance when key is set', () => {
      jest.resetModules();
      process.env.STRIPE_SECRET_KEY = 'sk_test_abc';

      const { getStripe } = require('@/lib/stripe');
      const stripe = getStripe();
      expect(stripe).toBeDefined();
    });
  });
});
