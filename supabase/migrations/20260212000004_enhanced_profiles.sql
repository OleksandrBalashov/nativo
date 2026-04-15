-- Phase 1.2: Enhanced Provider Profiles
-- Adds about_me, video_url, certificates, FAQ, before/after gallery, and computed badges

-- New fields on providers table
ALTER TABLE providers ADD COLUMN IF NOT EXISTS about_me text;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS video_url text;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS certificates text[] DEFAULT '{}';
ALTER TABLE providers ADD COLUMN IF NOT EXISTS faq jsonb DEFAULT '[]';

-- Before/After gallery table (pairs of images showing work results)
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

-- Enable RLS on portfolio pairs
ALTER TABLE provider_portfolio_pairs ENABLE ROW LEVEL SECURITY;

-- Anyone can view portfolio pairs
CREATE POLICY "portfolio_pairs_select" ON provider_portfolio_pairs
  FOR SELECT USING (true);

-- Providers can manage their own pairs
CREATE POLICY "portfolio_pairs_insert" ON provider_portfolio_pairs
  FOR INSERT WITH CHECK (
    provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid())
  );

CREATE POLICY "portfolio_pairs_update" ON provider_portfolio_pairs
  FOR UPDATE USING (
    provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid())
  );

CREATE POLICY "portfolio_pairs_delete" ON provider_portfolio_pairs
  FOR DELETE USING (
    provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid())
  );

-- Function to compute provider badges
CREATE OR REPLACE FUNCTION get_provider_badges(p_provider_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE
AS $$
DECLARE
  result jsonb := '[]'::jsonb;
  v_rating numeric;
  v_reviews_count integer;
  v_response_time numeric;
  v_created_at timestamptz;
  v_completed_orders integer;
BEGIN
  -- Get provider data
  SELECT rating, reviews_count, response_time_hours, created_at
  INTO v_rating, v_reviews_count, v_response_time, v_created_at
  FROM providers
  WHERE id = p_provider_id;

  IF NOT FOUND THEN
    RETURN result;
  END IF;

  -- "Top master" badge: rating > 4.8 AND reviews > 10
  IF v_rating > 4.8 AND v_reviews_count > 10 THEN
    result := result || '["top_master"]'::jsonb;
  END IF;

  -- "Fast responder" badge: avg response time < 1 hour
  IF v_response_time IS NOT NULL AND v_response_time < 1 THEN
    result := result || '["fast_responder"]'::jsonb;
  END IF;

  -- "Experienced" badge: on platform > 6 months
  IF v_created_at < now() - interval '6 months' THEN
    result := result || '["experienced"]'::jsonb;
  END IF;

  -- "Reliable" badge: > 20 completed orders
  SELECT COUNT(*) INTO v_completed_orders
  FROM responses r
  JOIN requests req ON req.id = r.request_id
  WHERE r.provider_id = p_provider_id
    AND r.is_accepted = true
    AND req.status = 'completed';

  IF v_completed_orders >= 20 THEN
    result := result || '["reliable"]'::jsonb;
  END IF;

  RETURN result;
END;
$$;

-- Update search_vector trigger to include about_me
CREATE OR REPLACE FUNCTION providers_update_search_vector()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('simple', coalesce(NEW.title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(NEW.description, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(NEW.about_me, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(array_to_string(NEW.skills, ' '), '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(NEW.city, '')), 'C');
  RETURN NEW;
END;
$$;
