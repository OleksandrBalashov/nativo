-- =============================================================================
-- Migration: Referrals, Gamification (Levels + Streaks), Loyalty Points,
--            Double-Blind Reviews
-- =============================================================================

-- ─────────────────────────────────────────────────
-- 1. REFERRAL PROGRAM
-- ─────────────────────────────────────────────────

-- Referral codes table
CREATE TABLE IF NOT EXISTS referral_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  bonus_amount NUMERIC(10,2) DEFAULT 15.00 NOT NULL,
  bonus_currency TEXT DEFAULT 'EUR' NOT NULL,
  max_uses INTEGER DEFAULT NULL, -- NULL = unlimited
  uses_count INTEGER DEFAULT 0 NOT NULL,
  is_active BOOLEAN DEFAULT true NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Referral tracking
CREATE TABLE IF NOT EXISTS referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_code_id UUID REFERENCES referral_codes(id),
  status TEXT DEFAULT 'pending' NOT NULL CHECK (status IN ('pending', 'qualified', 'rewarded', 'expired')),
  referrer_bonus NUMERIC(10,2) DEFAULT 15.00,
  referred_bonus NUMERIC(10,2) DEFAULT 15.00,
  referrer_rewarded BOOLEAN DEFAULT false NOT NULL,
  referred_rewarded BOOLEAN DEFAULT false NOT NULL,
  qualified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(referred_id) -- each user can only be referred once
);

-- Credits/wallet for bonuses
CREATE TABLE IF NOT EXISTS user_credits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  balance NUMERIC(10,2) DEFAULT 0 NOT NULL CHECK (balance >= 0),
  total_earned NUMERIC(10,2) DEFAULT 0 NOT NULL,
  total_spent NUMERIC(10,2) DEFAULT 0 NOT NULL,
  currency TEXT DEFAULT 'EUR' NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(user_id)
);

-- Credit transactions ledger
CREATE TABLE IF NOT EXISTS credit_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL, -- positive = credit, negative = debit
  type TEXT NOT NULL CHECK (type IN ('referral_bonus', 'welcome_bonus', 'review_bonus', 'loyalty_points', 'order_discount', 'purchase', 'expiry', 'admin_adjustment')),
  description TEXT,
  reference_id UUID, -- links to referral/order/review
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Add referral_code column to users for easy lookup
ALTER TABLE users ADD COLUMN IF NOT EXISTS referral_code TEXT UNIQUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS referred_by UUID REFERENCES auth.users(id);

-- RLS for referral tables
ALTER TABLE referral_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own referral codes" ON referral_codes FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create referral codes" ON referral_codes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can view own referrals" ON referrals FOR SELECT USING (auth.uid() = referrer_id OR auth.uid() = referred_id);
CREATE POLICY "Users can view own credits" ON user_credits FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can view own transactions" ON credit_transactions FOR SELECT USING (auth.uid() = user_id);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_referral_codes_user ON referral_codes(user_id);
CREATE INDEX IF NOT EXISTS idx_referral_codes_code ON referral_codes(code);
CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals(referrer_id);
CREATE INDEX IF NOT EXISTS idx_referrals_referred ON referrals(referred_id);
CREATE INDEX IF NOT EXISTS idx_credit_transactions_user ON credit_transactions(user_id);

-- ─────────────────────────────────────────────────
-- 2. GAMIFICATION: LEVELS + STREAKS + ACHIEVEMENTS
-- ─────────────────────────────────────────────────

-- Provider gamification stats
CREATE TABLE IF NOT EXISTS provider_gamification (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  -- Level system
  level TEXT DEFAULT 'newcomer' NOT NULL CHECK (level IN ('newcomer', 'rising', 'master', 'expert', 'legend')),
  xp INTEGER DEFAULT 0 NOT NULL,
  -- Streak tracking
  response_streak INTEGER DEFAULT 0 NOT NULL, -- consecutive days with <2h response
  best_response_streak INTEGER DEFAULT 0 NOT NULL,
  last_response_date DATE,
  -- Activity metrics
  orders_completed INTEGER DEFAULT 0 NOT NULL,
  orders_this_month INTEGER DEFAULT 0 NOT NULL,
  five_star_reviews INTEGER DEFAULT 0 NOT NULL,
  repeat_clients INTEGER DEFAULT 0 NOT NULL,
  profile_views_30d INTEGER DEFAULT 0 NOT NULL,
  -- Quest progress
  monthly_quest_target INTEGER DEFAULT 5 NOT NULL,
  monthly_quest_progress INTEGER DEFAULT 0 NOT NULL,
  -- Timestamps
  level_up_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(provider_id)
);

-- Achievement badges
CREATE TABLE IF NOT EXISTS achievements (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  icon TEXT NOT NULL, -- emoji
  category TEXT NOT NULL CHECK (category IN ('milestone', 'streak', 'quality', 'community', 'special')),
  xp_reward INTEGER DEFAULT 50 NOT NULL,
  sort_order INTEGER DEFAULT 0 NOT NULL
);

-- Provider earned achievements
CREATE TABLE IF NOT EXISTS provider_achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  achievement_id INTEGER NOT NULL REFERENCES achievements(id),
  earned_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(provider_id, achievement_id)
);

-- Seed default achievements
INSERT INTO achievements (slug, icon, category, xp_reward, sort_order) VALUES
  ('first_order', '🎯', 'milestone', 50, 1),
  ('five_orders', '⭐', 'milestone', 100, 2),
  ('ten_orders', '🏆', 'milestone', 200, 3),
  ('twenty_five_orders', '👑', 'milestone', 500, 4),
  ('fifty_orders', '💎', 'milestone', 1000, 5),
  ('streak_7', '🔥', 'streak', 100, 10),
  ('streak_14', '🔥🔥', 'streak', 200, 11),
  ('streak_30', '🔥🔥🔥', 'streak', 500, 12),
  ('five_star_ten', '🌟', 'quality', 200, 20),
  ('five_star_twenty_five', '✨', 'quality', 500, 21),
  ('verified_profile', '✅', 'quality', 100, 22),
  ('full_profile', '📋', 'quality', 50, 23),
  ('first_review_reply', '💬', 'community', 50, 30),
  ('ten_review_replies', '🗣️', 'community', 100, 31),
  ('monthly_quest', '🏅', 'special', 200, 40),
  ('speed_demon', '⚡', 'special', 150, 41)
ON CONFLICT (slug) DO NOTHING;

-- RLS
ALTER TABLE provider_gamification ENABLE ROW LEVEL SECURITY;
ALTER TABLE provider_achievements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view provider gamification" ON provider_gamification FOR SELECT USING (true);
CREATE POLICY "Anyone can view achievements" ON achievements FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anyone can view provider achievements" ON provider_achievements FOR SELECT USING (true);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_provider_gamification_provider ON provider_gamification(provider_id);
CREATE INDEX IF NOT EXISTS idx_provider_achievements_provider ON provider_achievements(provider_id);

-- ─────────────────────────────────────────────────
-- 3. NATIVO POINTS LOYALTY SYSTEM (for clients)
-- ─────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS loyalty_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  points INTEGER DEFAULT 0 NOT NULL CHECK (points >= 0),
  lifetime_points INTEGER DEFAULT 0 NOT NULL,
  tier TEXT DEFAULT 'bronze' NOT NULL CHECK (tier IN ('bronze', 'silver', 'gold', 'platinum')),
  tier_discount_pct NUMERIC(4,2) DEFAULT 0 NOT NULL, -- 0, 5, 10, 15
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(user_id)
);

CREATE TABLE IF NOT EXISTS loyalty_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  points INTEGER NOT NULL, -- positive = earned, negative = spent
  type TEXT NOT NULL CHECK (type IN ('order_earn', 'review_earn', 'referral_earn', 'welcome_earn', 'offpeak_bonus', 'redeem_discount', 'redeem_priority', 'expiry', 'admin')),
  description TEXT,
  reference_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- RLS
ALTER TABLE loyalty_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE loyalty_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own loyalty" ON loyalty_points FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can view own loyalty transactions" ON loyalty_transactions FOR SELECT USING (auth.uid() = user_id);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_loyalty_points_user ON loyalty_points(user_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_transactions_user ON loyalty_transactions(user_id);

-- Function to recalculate tier based on lifetime points
CREATE OR REPLACE FUNCTION update_loyalty_tier()
RETURNS TRIGGER AS $$
BEGIN
  NEW.tier = CASE
    WHEN NEW.lifetime_points >= 5000 THEN 'platinum'
    WHEN NEW.lifetime_points >= 2000 THEN 'gold'
    WHEN NEW.lifetime_points >= 500 THEN 'silver'
    ELSE 'bronze'
  END;
  NEW.tier_discount_pct = CASE
    WHEN NEW.tier = 'platinum' THEN 15
    WHEN NEW.tier = 'gold' THEN 10
    WHEN NEW.tier = 'silver' THEN 5
    ELSE 0
  END;
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER loyalty_tier_trigger
  BEFORE UPDATE OF lifetime_points ON loyalty_points
  FOR EACH ROW
  EXECUTE FUNCTION update_loyalty_tier();

-- ─────────────────────────────────────────────────
-- 4. DOUBLE-BLIND REVIEWS
-- ─────────────────────────────────────────────────

-- Add fields to existing reviews table for double-blind support
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS is_published BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS counterpart_review_id UUID REFERENCES reviews(id);
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS review_type TEXT DEFAULT 'client_to_provider' CHECK (review_type IN ('client_to_provider', 'provider_to_client'));

-- Provider reviews of clients
CREATE TABLE IF NOT EXISTS provider_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  request_id UUID, -- links to the original request/order
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  is_published BOOLEAN DEFAULT false NOT NULL, -- published after both sides review
  linked_review_id UUID, -- links to the client's review of the provider
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE provider_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view published provider reviews" ON provider_reviews FOR SELECT USING (is_published = true OR auth.uid() = client_id);
CREATE POLICY "Providers can create reviews" ON provider_reviews FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM providers WHERE id = provider_id AND user_id = auth.uid())
);

CREATE INDEX IF NOT EXISTS idx_provider_reviews_provider ON provider_reviews(provider_id);
CREATE INDEX IF NOT EXISTS idx_provider_reviews_client ON provider_reviews(client_id);
CREATE INDEX IF NOT EXISTS idx_provider_reviews_request ON provider_reviews(request_id);

-- Function to auto-publish both reviews when both exist
CREATE OR REPLACE FUNCTION publish_double_blind_reviews()
RETURNS TRIGGER AS $$
DECLARE
  matching_client_review RECORD;
  matching_provider_review RECORD;
BEGIN
  -- When a provider_reviews row is inserted, check if client already reviewed
  IF TG_TABLE_NAME = 'provider_reviews' AND NEW.request_id IS NOT NULL THEN
    SELECT * INTO matching_client_review
    FROM reviews
    WHERE request_id = NEW.request_id
      AND is_published = false
    LIMIT 1;

    IF matching_client_review.id IS NOT NULL THEN
      -- Both reviews exist — publish both
      UPDATE reviews SET is_published = true WHERE id = matching_client_review.id;
      NEW.is_published = true;
      NEW.linked_review_id = matching_client_review.id;
      -- Also link the client review back
      UPDATE reviews SET counterpart_review_id = NEW.id WHERE id = matching_client_review.id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER double_blind_provider_review
  BEFORE INSERT ON provider_reviews
  FOR EACH ROW
  EXECUTE FUNCTION publish_double_blind_reviews();

-- Similar trigger for when a client review arrives first
CREATE OR REPLACE FUNCTION publish_double_blind_client_review()
RETURNS TRIGGER AS $$
DECLARE
  matching_provider_review RECORD;
BEGIN
  IF NEW.request_id IS NOT NULL AND NEW.is_published = false THEN
    SELECT * INTO matching_provider_review
    FROM provider_reviews
    WHERE request_id = NEW.request_id
      AND is_published = false
    LIMIT 1;

    IF matching_provider_review.id IS NOT NULL THEN
      -- Both reviews exist — publish both
      UPDATE provider_reviews SET is_published = true, linked_review_id = NEW.id WHERE id = matching_provider_review.id;
      NEW.is_published = true;
      NEW.counterpart_review_id = matching_provider_review.id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER double_blind_client_review
  BEFORE INSERT ON reviews
  FOR EACH ROW
  EXECUTE FUNCTION publish_double_blind_client_review();

-- ─────────────────────────────────────────────────
-- 5. Generate referral codes for existing users
-- ─────────────────────────────────────────────────
INSERT INTO referral_codes (user_id, code)
SELECT id, 'NTV-' || UPPER(SUBSTR(MD5(id::text || 'nativo'), 1, 6))
FROM auth.users
ON CONFLICT DO NOTHING;

-- Generate referral_code on users table for quick access
UPDATE users SET referral_code = rc.code
FROM referral_codes rc
WHERE rc.user_id = users.id AND users.referral_code IS NULL;
