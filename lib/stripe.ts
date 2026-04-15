import Stripe from 'stripe';

let _stripe: Stripe | null = null;

export function getStripe(): Stripe {
  if (!_stripe) {
    if (!process.env.STRIPE_SECRET_KEY) {
      throw new Error('STRIPE_SECRET_KEY is not set');
    }
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: '2026-01-28.clover' as Stripe.LatestApiVersion,
      typescript: true,
    });
  }
  return _stripe;
}

// Backwards-compatible export (lazy getter)
export const stripe = new Proxy({} as Stripe, {
  get(_, prop) {
    return (getStripe() as any)[prop];
  },
});

// Price IDs for subscription plans (set in Stripe Dashboard)
export const PLAN_PRICES = {
  pro: process.env.STRIPE_PRO_PRICE_ID || '',
  business: process.env.STRIPE_BUSINESS_PRICE_ID || '',
} as const;

// Plan limits and features
export const PLAN_FEATURES = {
  free: {
    responses_per_month: 5,
    portfolio_photos: 5,
    service_cities: 1,
    analytics: 'basic',
    badge: null,
    video: false,
    templates: false,
    search_priority: false,
  },
  pro: {
    responses_per_month: -1, // unlimited
    portfolio_photos: 20,
    service_cities: 3,
    analytics: 'advanced',
    badge: 'pro',
    video: true,
    templates: true,
    search_priority: false,
  },
  business: {
    responses_per_month: -1, // unlimited
    portfolio_photos: -1, // unlimited
    service_cities: -1, // unlimited (whole country)
    analytics: 'full',
    badge: 'business',
    video: true,
    templates: true,
    search_priority: true,
  },
} as const;

export type PlanType = keyof typeof PLAN_FEATURES;
