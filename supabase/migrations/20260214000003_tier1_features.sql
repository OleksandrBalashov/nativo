-- =============================================================
-- Tier 1 Features Migration
-- 1. Enhanced Language Smart Matching
-- 2. Provider Reputation Levels
-- 3. Instant Booking
-- 4. Chat Presence & Read Receipts
-- =============================================================

-- -------------------------------------------------------
-- 1. ENHANCED LANGUAGE SMART MATCHING
-- -------------------------------------------------------

-- Ensure GIN index on languages_spoken for fast array searches
CREATE INDEX IF NOT EXISTS idx_providers_languages_gin ON providers USING GIN (languages_spoken);

-- Function to boost language-matching providers in standard search
CREATE OR REPLACE FUNCTION search_providers_with_language_boost(
  p_preferred_lang TEXT DEFAULT NULL,
  p_category_id INTEGER DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_country TEXT DEFAULT NULL,
  p_verified_only BOOLEAN DEFAULT FALSE,
  p_sort_by TEXT DEFAULT 'relevance',
  p_limit INTEGER DEFAULT 20,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  provider_id UUID,
  language_match BOOLEAN,
  sort_score NUMERIC,
  total_count BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH filtered AS (
    SELECT
      p.id,
      p.rating,
      p.reviews_count,
      p.created_at,
      p.price_from,
      p.updated_at,
      CASE
        WHEN p_preferred_lang IS NOT NULL
             AND p.languages_spoken @> ARRAY[p_preferred_lang]
        THEN TRUE
        ELSE FALSE
      END AS lang_match,
      COUNT(*) OVER() AS cnt
    FROM providers p
    WHERE p.is_active = TRUE
      AND (p_category_id IS NULL OR p.category_id = p_category_id)
      AND (p_city IS NULL OR p.city = p_city)
      AND (p_country IS NULL OR p.country = p_country)
      AND (p_verified_only = FALSE OR p.is_verified = TRUE)
  )
  SELECT
    f.id AS provider_id,
    f.lang_match AS language_match,
    -- Language match gets +1000 boost to always appear first
    (CASE WHEN f.lang_match THEN 1000 ELSE 0 END
     + CASE p_sort_by
         WHEN 'rating' THEN COALESCE(f.rating, 0) * 100
         WHEN 'reviews' THEN COALESCE(f.reviews_count, 0)::NUMERIC
         WHEN 'newest' THEN EXTRACT(EPOCH FROM f.created_at) / 10000
         WHEN 'price_asc' THEN -COALESCE(f.price_from, 9999)
         WHEN 'price_desc' THEN COALESCE(f.price_from, 0)
         ELSE COALESCE(f.rating, 0) * 100 + COALESCE(f.reviews_count, 0)
       END
    ) AS sort_score,
    f.cnt AS total_count
  FROM filtered f
  ORDER BY sort_score DESC
  LIMIT p_limit OFFSET p_offset;
END;
$$;

-- -------------------------------------------------------
-- 2. PROVIDER REPUTATION LEVELS
-- -------------------------------------------------------

-- Add completed_orders counter to providers if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'providers' AND column_name = 'completed_orders'
  ) THEN
    ALTER TABLE providers ADD COLUMN completed_orders INTEGER DEFAULT 0;
  END IF;
END $$;

-- Add reputation_level computed column (or materialized)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'providers' AND column_name = 'reputation_level'
  ) THEN
    ALTER TABLE providers ADD COLUMN reputation_level TEXT DEFAULT 'new';
  END IF;
END $$;

-- Add response_time_avg (in minutes) for tracking provider responsiveness
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'providers' AND column_name = 'response_time_avg'
  ) THEN
    ALTER TABLE providers ADD COLUMN response_time_avg INTEGER DEFAULT NULL;
  END IF;
END $$;

-- Function to recalculate provider reputation level
CREATE OR REPLACE FUNCTION calculate_reputation_level(
  p_is_verified BOOLEAN,
  p_rating NUMERIC,
  p_reviews_count INTEGER,
  p_completed_orders INTEGER
)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  IF p_is_verified = TRUE
     AND COALESCE(p_rating, 0) >= 4.8
     AND COALESCE(p_reviews_count, 0) >= 25
     AND COALESCE(p_completed_orders, 0) >= 25
  THEN
    RETURN 'top';
  END IF;

  IF p_is_verified = TRUE
     AND COALESCE(p_rating, 0) >= 4.5
     AND COALESCE(p_reviews_count, 0) >= 10
     AND COALESCE(p_completed_orders, 0) >= 10
  THEN
    RETURN 'established';
  END IF;

  IF p_is_verified = TRUE AND COALESCE(p_reviews_count, 0) >= 3 THEN
    RETURN 'verified';
  END IF;

  RETURN 'new';
END;
$$;

-- Trigger to auto-update reputation_level when relevant fields change
CREATE OR REPLACE FUNCTION update_provider_reputation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.reputation_level := calculate_reputation_level(
    NEW.is_verified,
    NEW.rating,
    NEW.reviews_count,
    NEW.completed_orders
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_update_reputation ON providers;
CREATE TRIGGER trg_update_reputation
  BEFORE INSERT OR UPDATE OF is_verified, rating, reviews_count, completed_orders
  ON providers
  FOR EACH ROW
  EXECUTE FUNCTION update_provider_reputation();

-- Update existing providers' reputation levels
UPDATE providers
SET reputation_level = calculate_reputation_level(
  is_verified,
  rating,
  reviews_count,
  completed_orders
)
WHERE reputation_level IS NULL OR reputation_level = 'new';

-- Index for filtering by reputation level
CREATE INDEX IF NOT EXISTS idx_providers_reputation ON providers (reputation_level);

-- -------------------------------------------------------
-- 3. INSTANT BOOKING
-- -------------------------------------------------------

-- Add instant_booking flag to providers
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'providers' AND column_name = 'instant_booking'
  ) THEN
    ALTER TABLE providers ADD COLUMN instant_booking BOOLEAN DEFAULT FALSE;
  END IF;
END $$;

-- Add confirmed_at timestamp to bookings for instant booking tracking
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'confirmed_at'
  ) THEN
    ALTER TABLE bookings ADD COLUMN confirmed_at TIMESTAMPTZ DEFAULT NULL;
  END IF;
END $$;

-- Auto-set confirmed_at when booking status changes to 'confirmed'
CREATE OR REPLACE FUNCTION set_booking_confirmed_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status = 'confirmed' AND (OLD.status IS NULL OR OLD.status != 'confirmed') THEN
    NEW.confirmed_at := NOW();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_booking_confirmed ON bookings;
CREATE TRIGGER trg_booking_confirmed
  BEFORE INSERT OR UPDATE OF status
  ON bookings
  FOR EACH ROW
  EXECUTE FUNCTION set_booking_confirmed_at();

-- -------------------------------------------------------
-- 4. CHAT PRESENCE & READ RECEIPTS
-- -------------------------------------------------------

-- Add last_seen_at for presence tracking (if not exists)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'last_seen_at'
  ) THEN
    ALTER TABLE users ADD COLUMN last_seen_at TIMESTAMPTZ DEFAULT NULL;
  END IF;
END $$;

-- Add is_online boolean for quick lookup
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'is_online'
  ) THEN
    ALTER TABLE users ADD COLUMN is_online BOOLEAN DEFAULT FALSE;
  END IF;
END $$;

-- Add read_at timestamp to messages for read receipts
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'messages' AND column_name = 'read_at'
  ) THEN
    ALTER TABLE messages ADD COLUMN read_at TIMESTAMPTZ DEFAULT NULL;
  END IF;
END $$;

-- Function to update user heartbeat (called periodically from client)
CREATE OR REPLACE FUNCTION update_user_heartbeat(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE users
  SET last_seen_at = NOW(),
      is_online = TRUE
  WHERE id = p_user_id;
END;
$$;

-- Function to mark users as offline if no heartbeat for 5 minutes
CREATE OR REPLACE FUNCTION mark_inactive_users_offline()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  affected INTEGER;
BEGIN
  UPDATE users
  SET is_online = FALSE
  WHERE is_online = TRUE
    AND last_seen_at < NOW() - INTERVAL '5 minutes';

  GET DIAGNOSTICS affected = ROW_COUNT;
  RETURN affected;
END;
$$;

-- Index for presence queries
CREATE INDEX IF NOT EXISTS idx_users_online ON users (is_online) WHERE is_online = TRUE;
CREATE INDEX IF NOT EXISTS idx_messages_read ON messages (conversation_id, is_read) WHERE is_read = FALSE;

-- -------------------------------------------------------
-- 5. PROVIDER RESPONSE TIME TRACKING
-- -------------------------------------------------------

-- Function to calculate average response time for a provider
-- Called when a provider sends their first response to a request
CREATE OR REPLACE FUNCTION update_provider_response_time(
  p_provider_user_id UUID,
  p_request_created_at TIMESTAMPTZ,
  p_response_created_at TIMESTAMPTZ
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  response_minutes INTEGER;
  current_avg INTEGER;
  response_count INTEGER;
BEGIN
  -- Calculate response time in minutes
  response_minutes := EXTRACT(EPOCH FROM (p_response_created_at - p_request_created_at)) / 60;

  -- Don't count negative or zero values
  IF response_minutes <= 0 THEN
    RETURN;
  END IF;

  -- Cap at 48 hours (2880 minutes) to avoid outlier skew
  IF response_minutes > 2880 THEN
    response_minutes := 2880;
  END IF;

  -- Get current average and count
  SELECT
    COALESCE(p.response_time_avg, response_minutes),
    COALESCE(p.reviews_count, 0)
  INTO current_avg, response_count
  FROM providers p
  WHERE p.user_id = p_provider_user_id
  LIMIT 1;

  -- Calculate rolling average (weighted)
  IF response_count = 0 THEN
    current_avg := response_minutes;
  ELSE
    current_avg := (current_avg * response_count + response_minutes) / (response_count + 1);
  END IF;

  -- Update provider
  UPDATE providers
  SET response_time_avg = current_avg
  WHERE user_id = p_provider_user_id;
END;
$$;

-- -------------------------------------------------------
-- DONE
-- -------------------------------------------------------
