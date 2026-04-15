-- Phase 3: Monetization - Subscriptions, Promoted Listings, Payments
-- ====================================================================

-- Subscription plan enum
DO $$ BEGIN
  CREATE TYPE subscription_plan AS ENUM ('free', 'pro', 'business');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Subscription status enum
DO $$ BEGIN
  CREATE TYPE subscription_status AS ENUM ('active', 'canceled', 'past_due', 'trialing', 'incomplete');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Promoted listing status enum
DO $$ BEGIN
  CREATE TYPE promotion_status AS ENUM ('active', 'paused', 'expired', 'pending');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Payment status enum
DO $$ BEGIN
  CREATE TYPE payment_status AS ENUM ('pending', 'succeeded', 'failed', 'refunded');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ====================================================================
-- Subscriptions table
-- ====================================================================
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider_id UUID REFERENCES providers(id) ON DELETE SET NULL,
  plan subscription_plan NOT NULL DEFAULT 'free',
  status subscription_status NOT NULL DEFAULT 'active',
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  stripe_price_id TEXT,
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  cancel_at_period_end BOOLEAN DEFAULT false,
  trial_end TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id)
);

-- ====================================================================
-- Promoted listings table
-- ====================================================================
CREATE TABLE IF NOT EXISTS promoted_listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  status promotion_status NOT NULL DEFAULT 'pending',
  budget_weekly NUMERIC(10,2) NOT NULL DEFAULT 5.00,
  spent_total NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  stripe_payment_intent_id TEXT,
  start_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  end_date TIMESTAMPTZ,
  auto_renew BOOLEAN DEFAULT true,
  target_categories UUID[],
  target_cities TEXT[],
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ====================================================================
-- Payments / invoices table
-- ====================================================================
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL, -- 'subscription', 'promotion', 'escrow_commission', 'lead_fee'
  amount NUMERIC(10,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'EUR',
  status payment_status NOT NULL DEFAULT 'pending',
  stripe_payment_intent_id TEXT,
  stripe_invoice_id TEXT,
  description TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ====================================================================
-- Provider response limits (for free tier: 5/month)
-- ====================================================================
CREATE TABLE IF NOT EXISTS response_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  month TEXT NOT NULL, -- '2026-02' format
  responses_used INTEGER NOT NULL DEFAULT 0,
  responses_limit INTEGER NOT NULL DEFAULT 5,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(provider_id, month)
);

-- ====================================================================
-- Add subscription-related fields to providers
-- ====================================================================
ALTER TABLE providers ADD COLUMN IF NOT EXISTS subscription_plan subscription_plan DEFAULT 'free';
ALTER TABLE providers ADD COLUMN IF NOT EXISTS stripe_account_id TEXT;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS stripe_onboarding_complete BOOLEAN DEFAULT false;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS is_promoted BOOLEAN DEFAULT false;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS promotion_boost NUMERIC(3,2) DEFAULT 1.00;

-- ====================================================================
-- Indexes
-- ====================================================================
CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_stripe_customer ON subscriptions(stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_stripe_sub ON subscriptions(stripe_subscription_id);
CREATE INDEX IF NOT EXISTS idx_promoted_listings_provider ON promoted_listings(provider_id);
CREATE INDEX IF NOT EXISTS idx_promoted_listings_status ON promoted_listings(status) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_stripe_pi ON payments(stripe_payment_intent_id);
CREATE INDEX IF NOT EXISTS idx_response_limits_provider_month ON response_limits(provider_id, month);
CREATE INDEX IF NOT EXISTS idx_providers_subscription ON providers(subscription_plan);
CREATE INDEX IF NOT EXISTS idx_providers_promoted ON providers(is_promoted) WHERE is_promoted = true;

-- ====================================================================
-- RLS Policies
-- ====================================================================
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE promoted_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE response_limits ENABLE ROW LEVEL SECURITY;

-- Subscriptions: users can view their own
CREATE POLICY "Users can view own subscription"
  ON subscriptions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own subscription"
  ON subscriptions FOR UPDATE
  USING (auth.uid() = user_id);

-- Promoted listings: provider owners can manage
CREATE POLICY "Provider owners can view promoted listings"
  ON promoted_listings FOR SELECT
  USING (provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid()));

CREATE POLICY "Provider owners can manage promoted listings"
  ON promoted_listings FOR ALL
  USING (provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid()));

-- Payments: users can view their own
CREATE POLICY "Users can view own payments"
  ON payments FOR SELECT
  USING (auth.uid() = user_id);

-- Response limits: provider owners can view
CREATE POLICY "Provider owners can view response limits"
  ON response_limits FOR SELECT
  USING (provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid()));

-- ====================================================================
-- Triggers
-- ====================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$ BEGIN
  CREATE TRIGGER set_subscriptions_updated_at
    BEFORE UPDATE ON subscriptions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TRIGGER set_promoted_listings_updated_at
    BEFORE UPDATE ON promoted_listings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TRIGGER set_payments_updated_at
    BEFORE UPDATE ON payments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
