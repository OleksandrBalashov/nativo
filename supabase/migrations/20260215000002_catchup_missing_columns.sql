-- Catch-up migration: apply all missing columns/tables from migrations
-- that were marked as "applied" via repair but never actually executed.
-- All statements use IF NOT EXISTS / IF EXISTS for idempotency.

-- ============================================================
-- From 20260212000001: Language search + country
-- ============================================================
ALTER TABLE providers ADD COLUMN IF NOT EXISTS languages_spoken text[] NOT NULL DEFAULT '{uk,ru}';
ALTER TABLE providers ADD COLUMN IF NOT EXISTS country text NOT NULL DEFAULT 'DE';
ALTER TABLE users ADD COLUMN IF NOT EXISTS preferred_service_language text DEFAULT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS onboarding_completed boolean NOT NULL DEFAULT false;
ALTER TABLE requests ADD COLUMN IF NOT EXISTS country text NOT NULL DEFAULT 'DE';

CREATE INDEX IF NOT EXISTS idx_providers_languages_spoken ON providers USING GIN (languages_spoken);
CREATE INDEX IF NOT EXISTS idx_providers_country ON providers (country);
CREATE INDEX IF NOT EXISTS idx_requests_country ON requests (country);
CREATE INDEX IF NOT EXISTS idx_users_preferred_service_language ON users (preferred_service_language);
CREATE INDEX IF NOT EXISTS idx_providers_country_languages ON providers (country, is_active) INCLUDE (languages_spoken);

UPDATE providers SET languages_spoken = '{uk,ru}' WHERE languages_spoken = '{}' OR languages_spoken IS NULL;
UPDATE users SET onboarding_completed = true WHERE created_at < NOW();

-- ============================================================
-- From 20260212000003: Smart search
-- ============================================================
ALTER TABLE providers ADD COLUMN IF NOT EXISTS skills text[] NOT NULL DEFAULT '{}';
ALTER TABLE providers ADD COLUMN IF NOT EXISTS search_vector tsvector;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS last_activity_at timestamptz DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_providers_skills ON providers USING GIN (skills);
CREATE INDEX IF NOT EXISTS idx_providers_search_vector ON providers USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_providers_last_activity ON providers (last_activity_at DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_providers_active_rating ON providers (is_active, rating DESC) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_providers_category_active ON providers (category_id, is_active) WHERE is_active = true;

UPDATE providers SET last_activity_at = updated_at WHERE last_activity_at IS NULL;

-- ============================================================
-- From 20260212000004: Enhanced profiles
-- ============================================================
ALTER TABLE providers ADD COLUMN IF NOT EXISTS about_me text;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS video_url text;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS certificates text[] DEFAULT '{}';
ALTER TABLE providers ADD COLUMN IF NOT EXISTS faq jsonb DEFAULT '[]';

CREATE TABLE IF NOT EXISTS provider_portfolio_pairs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  provider_id uuid NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  before_image_url text NOT NULL,
  after_image_url text NOT NULL,
  caption text,
  sort_order integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_portfolio_pairs_provider ON provider_portfolio_pairs(provider_id);

-- ============================================================
-- From 20260212000005: Client onboarding
-- ============================================================
ALTER TABLE users ADD COLUMN IF NOT EXISTS preferred_categories integer[] DEFAULT '{}';

-- ============================================================
-- From 20260212000006: Quick requests
-- ============================================================
ALTER TABLE requests ADD COLUMN IF NOT EXISTS is_quick boolean DEFAULT false;
CREATE INDEX IF NOT EXISTS idx_requests_is_quick ON requests (is_quick) WHERE is_quick = true;

-- ============================================================
-- From 20260212000008: Escrow safety (types + tables)
-- ============================================================
DO $$ BEGIN CREATE TYPE escrow_status AS ENUM ('pending','funded','released','disputed','refunded','cancelled'); EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN CREATE TYPE dispute_status AS ENUM ('open','under_review','resolved_refund','resolved_release','resolved_partial','closed'); EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS escrow_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid REFERENCES requests(id) ON DELETE SET NULL,
  booking_id uuid REFERENCES bookings(id) ON DELETE SET NULL,
  response_id uuid REFERENCES responses(id) ON DELETE SET NULL,
  client_id uuid NOT NULL REFERENCES users(id),
  provider_id uuid NOT NULL REFERENCES users(id),
  amount decimal(10,2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL DEFAULT 'EUR',
  status escrow_status NOT NULL DEFAULT 'pending',
  description text,
  funded_at timestamptz,
  released_at timestamptz,
  disputed_at timestamptz,
  refunded_at timestamptz,
  cancelled_at timestamptz,
  auto_release_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS disputes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escrow_id uuid NOT NULL REFERENCES escrow_transactions(id) ON DELETE CASCADE,
  opened_by uuid NOT NULL REFERENCES users(id),
  reason text NOT NULL,
  description text,
  evidence_urls text[] DEFAULT '{}',
  status dispute_status NOT NULL DEFAULT 'open',
  resolution text,
  resolution_amount decimal(10,2),
  admin_id uuid REFERENCES users(id),
  admin_notes text,
  resolved_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS escrow_id uuid;
ALTER TABLE requests ADD COLUMN IF NOT EXISTS require_verified boolean DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_escrow_client ON escrow_transactions (client_id);
CREATE INDEX IF NOT EXISTS idx_escrow_provider ON escrow_transactions (provider_id);
CREATE INDEX IF NOT EXISTS idx_escrow_status ON escrow_transactions (status);
CREATE INDEX IF NOT EXISTS idx_disputes_escrow ON disputes (escrow_id);

-- ============================================================
-- From 20260212000009: Social proof
-- ============================================================
ALTER TABLE providers ADD COLUMN IF NOT EXISTS google_place_id text;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS google_rating numeric(2,1);
ALTER TABLE providers ADD COLUMN IF NOT EXISTS google_reviews_count integer DEFAULT 0;

CREATE TABLE IF NOT EXISTS google_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  google_review_id text NOT NULL,
  author_name text NOT NULL,
  author_photo_url text,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  text text,
  time timestamptz NOT NULL,
  language text,
  imported_at timestamptz DEFAULT now(),
  UNIQUE(provider_id, google_review_id)
);

CREATE TABLE IF NOT EXISTS user_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source text NOT NULL DEFAULT 'manual',
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, contact_id)
);

CREATE TABLE IF NOT EXISTS referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL REFERENCES users(id),
  referred_id uuid NOT NULL REFERENCES users(id),
  provider_id uuid NOT NULL REFERENCES providers(id),
  message text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_google_reviews_provider ON google_reviews (provider_id);
CREATE INDEX IF NOT EXISTS idx_user_contacts_user ON user_contacts (user_id);
CREATE INDEX IF NOT EXISTS idx_referrals_referred ON referrals (referred_id);

-- ============================================================
-- From 20260212000010: Monetization
-- ============================================================
DO $$ BEGIN CREATE TYPE subscription_plan AS ENUM ('free','basic','pro','premium'); EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN CREATE TYPE subscription_status AS ENUM ('active','past_due','cancelled','trialing','paused'); EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN CREATE TYPE promotion_status AS ENUM ('pending','active','paused','expired','cancelled'); EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN CREATE TYPE payment_status AS ENUM ('pending','succeeded','failed','refunded'); EXCEPTION WHEN duplicate_object THEN null; END $$;

ALTER TABLE providers ADD COLUMN IF NOT EXISTS subscription_plan subscription_plan DEFAULT 'free';
ALTER TABLE providers ADD COLUMN IF NOT EXISTS stripe_account_id TEXT;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS stripe_onboarding_complete BOOLEAN DEFAULT false;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS is_promoted BOOLEAN DEFAULT false;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS promotion_boost NUMERIC(3,2) DEFAULT 1.00;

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

CREATE TABLE IF NOT EXISTS response_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  month TEXT NOT NULL,
  responses_used INTEGER NOT NULL DEFAULT 0,
  responses_limit INTEGER NOT NULL DEFAULT 5,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(provider_id, month)
);

-- ============================================================
-- From 20260212000011: Multi-currency
-- ============================================================
ALTER TABLE providers ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'EUR';
ALTER TABLE providers ADD COLUMN IF NOT EXISTS verification_type TEXT;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS verification_number TEXT;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS verification_document_url TEXT;

-- ============================================================
-- From 20260212000013: AI features
-- ============================================================
ALTER TABLE messages ADD COLUMN IF NOT EXISTS original_language TEXT;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS translations JSONB DEFAULT '{}';
ALTER TABLE providers ADD COLUMN IF NOT EXISTS ai_description TEXT;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS ai_description_language TEXT;

-- ============================================================
-- From 20260214000003: Tier 1 features
-- ============================================================
ALTER TABLE providers ADD COLUMN IF NOT EXISTS completed_orders INTEGER DEFAULT 0;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS reputation_level TEXT DEFAULT 'new';
ALTER TABLE providers ADD COLUMN IF NOT EXISTS response_time_avg INTEGER DEFAULT NULL;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS instant_booking BOOLEAN DEFAULT FALSE;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_online BOOLEAN DEFAULT FALSE;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ DEFAULT NULL;

-- ============================================================
-- From 20260215000001: Native languages
-- ============================================================
ALTER TABLE providers ADD COLUMN IF NOT EXISTS native_languages text[] NOT NULL DEFAULT '{}';
