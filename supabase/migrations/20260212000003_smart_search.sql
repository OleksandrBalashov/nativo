-- Phase 1.1: Smart search and matching
-- Adds: skills/tags, full-text search (tsvector), activity tracking, search RPC functions

-- ============================================================
-- 1. Skills/Tags for Providers
-- ============================================================

-- Add skills array to providers
ALTER TABLE providers
  ADD COLUMN IF NOT EXISTS skills text[] NOT NULL DEFAULT '{}';

-- GIN index for fast array search on skills
CREATE INDEX IF NOT EXISTS idx_providers_skills
  ON providers USING GIN (skills);

-- ============================================================
-- 2. Full-Text Search (tsvector)
-- ============================================================

-- Add tsvector column for combined search
ALTER TABLE providers
  ADD COLUMN IF NOT EXISTS search_vector tsvector;

-- GIN index for full-text search
CREATE INDEX IF NOT EXISTS idx_providers_search_vector
  ON providers USING GIN (search_vector);

-- Function to build search vector from multiple fields
-- Uses 'simple' config for multi-language support (no stemming but works for all languages)
CREATE OR REPLACE FUNCTION providers_update_search_vector()
RETURNS TRIGGER AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('simple', coalesce(NEW.title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(NEW.description, '')), 'B') ||
    setweight(to_tsvector('simple', array_to_string(coalesce(NEW.skills, '{}'), ' ')), 'B') ||
    setweight(to_tsvector('simple', coalesce(NEW.city, '')), 'C') ||
    setweight(to_tsvector('simple', coalesce(NEW.suggested_category, '')), 'D');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update search vector on insert/update
DROP TRIGGER IF EXISTS trg_providers_search_vector ON providers;
CREATE TRIGGER trg_providers_search_vector
  BEFORE INSERT OR UPDATE OF title, description, skills, city, suggested_category
  ON providers
  FOR EACH ROW
  EXECUTE FUNCTION providers_update_search_vector();

-- Backfill existing providers' search vectors
UPDATE providers SET search_vector =
  setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
  setweight(to_tsvector('simple', coalesce(description, '')), 'B') ||
  setweight(to_tsvector('simple', array_to_string(coalesce(skills, '{}'), ' ')), 'B') ||
  setweight(to_tsvector('simple', coalesce(city, '')), 'C') ||
  setweight(to_tsvector('simple', coalesce(suggested_category, '')), 'D');

-- ============================================================
-- 3. Activity Tracking
-- ============================================================

-- Add last_activity_at to providers for "recently active" sorting
ALTER TABLE providers
  ADD COLUMN IF NOT EXISTS last_activity_at timestamptz DEFAULT now();

-- Index for sorting by activity
CREATE INDEX IF NOT EXISTS idx_providers_last_activity
  ON providers (last_activity_at DESC NULLS LAST);

-- Backfill last_activity_at from updated_at
UPDATE providers SET last_activity_at = updated_at
WHERE last_activity_at IS NULL;

-- Function to update provider activity timestamp
CREATE OR REPLACE FUNCTION update_provider_activity()
RETURNS TRIGGER AS $$
BEGIN
  -- Update the provider's last_activity_at when relevant events happen
  UPDATE providers SET last_activity_at = now()
  WHERE id = NEW.provider_id OR user_id = NEW.user_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger on messages - provider activity when they send a message
-- (only fires if the chat involves a provider)
CREATE OR REPLACE FUNCTION update_provider_activity_on_message()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE providers SET last_activity_at = now()
  WHERE user_id = NEW.sender_id AND is_active = true;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_provider_activity_on_message ON messages;
CREATE TRIGGER trg_provider_activity_on_message
  AFTER INSERT ON messages
  FOR EACH ROW
  EXECUTE FUNCTION update_provider_activity_on_message();

-- Trigger on reviews - provider activity when they receive a review
CREATE OR REPLACE FUNCTION update_provider_activity_on_review()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE providers SET last_activity_at = now()
  WHERE id = NEW.provider_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_provider_activity_on_review ON reviews;
CREATE TRIGGER trg_provider_activity_on_review
  AFTER INSERT ON reviews
  FOR EACH ROW
  EXECUTE FUNCTION update_provider_activity_on_review();

-- Trigger on responses - provider activity when they respond to a request
CREATE OR REPLACE FUNCTION update_provider_activity_on_response()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE providers SET last_activity_at = now()
  WHERE id = NEW.provider_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_provider_activity_on_response ON responses;
CREATE TRIGGER trg_provider_activity_on_response
  AFTER INSERT ON responses
  FOR EACH ROW
  EXECUTE FUNCTION update_provider_activity_on_response();

-- ============================================================
-- 4. Smart Search RPC Function
-- ============================================================

-- Main smart search function with relevance scoring
CREATE OR REPLACE FUNCTION search_providers_smart(
  search_query text DEFAULT NULL,
  filter_category_id integer DEFAULT NULL,
  filter_city text DEFAULT NULL,
  filter_country text DEFAULT NULL,
  filter_language text DEFAULT NULL,
  filter_verified boolean DEFAULT NULL,
  preferred_lang text DEFAULT NULL,
  sort_by text DEFAULT 'relevance',
  page_num integer DEFAULT 1,
  page_size integer DEFAULT 20
)
RETURNS TABLE(
  provider_id uuid,
  relevance_score float,
  language_match boolean,
  total_count bigint
) AS $$
DECLARE
  ts_query tsquery;
  offset_val integer;
BEGIN
  offset_val := (page_num - 1) * page_size;

  -- Build tsquery from search string (if provided)
  IF search_query IS NOT NULL AND trim(search_query) <> '' THEN
    -- Split words and join with & for AND matching, use :* for prefix matching
    ts_query := to_tsquery('simple',
      array_to_string(
        array(
          SELECT word || ':*'
          FROM unnest(string_to_array(trim(regexp_replace(search_query, '[^\w\s]', '', 'g')), ' ')) AS word
          WHERE word <> ''
        ),
        ' & '
      )
    );
  END IF;

  RETURN QUERY
  WITH scored AS (
    SELECT
      p.id AS pid,
      -- Relevance scoring components
      CASE
        WHEN ts_query IS NOT NULL AND p.search_vector @@ ts_query
        THEN ts_rank_cd(p.search_vector, ts_query, 32) * 10
        ELSE 0
      END +
      -- Language match bonus (if user has preferred language)
      CASE
        WHEN preferred_lang IS NOT NULL AND preferred_lang = ANY(p.languages_spoken)
        THEN 5.0
        ELSE 0
      END +
      -- Rating bonus (normalized 0-2)
      (COALESCE(p.rating, 0) / 5.0) * 2.0 +
      -- Reviews count bonus (logarithmic, max ~2)
      LEAST(ln(GREATEST(p.reviews_count, 1) + 1), 2.0) +
      -- Verification bonus
      CASE WHEN p.is_verified THEN 1.5 ELSE 0 END +
      -- Activity recency bonus (max 1.5, decays over 30 days)
      GREATEST(0, 1.5 - EXTRACT(EPOCH FROM (now() - COALESCE(p.last_activity_at, p.created_at))) / (30 * 86400)) +
      -- Response time bonus (fast responders get boost)
      CASE
        WHEN p.response_time_hours IS NOT NULL AND p.response_time_hours <= 1 THEN 1.0
        WHEN p.response_time_hours IS NOT NULL AND p.response_time_hours <= 4 THEN 0.5
        ELSE 0
      END
      AS score,
      -- Whether this provider matches user's preferred language
      CASE
        WHEN preferred_lang IS NOT NULL AND preferred_lang = ANY(p.languages_spoken)
        THEN true
        ELSE false
      END AS lang_match,
      COUNT(*) OVER() AS cnt
    FROM providers p
    WHERE p.is_active = true
      -- Full-text search filter
      AND (ts_query IS NULL OR p.search_vector @@ ts_query)
      -- Category filter
      AND (filter_category_id IS NULL OR p.category_id = filter_category_id)
      -- City filter
      AND (filter_city IS NULL OR p.city = filter_city)
      -- Country filter
      AND (filter_country IS NULL OR p.country = filter_country)
      -- Language filter
      AND (filter_language IS NULL OR filter_language = ANY(p.languages_spoken))
      -- Verified filter
      AND (filter_verified IS NULL OR p.is_verified = filter_verified)
  )
  SELECT
    scored.pid,
    scored.score,
    scored.lang_match,
    scored.cnt
  FROM scored
  ORDER BY
    CASE sort_by
      WHEN 'relevance' THEN scored.score
      WHEN 'rating' THEN (SELECT COALESCE(pr.rating, 0) FROM providers pr WHERE pr.id = scored.pid)
      ELSE scored.score
    END DESC,
    CASE sort_by
      WHEN 'newest' THEN (SELECT created_at FROM providers pr WHERE pr.id = scored.pid)
      ELSE NULL::timestamptz
    END DESC NULLS LAST,
    CASE sort_by
      WHEN 'price_asc' THEN (SELECT COALESCE(pr.price_from, 999999) FROM providers pr WHERE pr.id = scored.pid)
      ELSE NULL::numeric
    END ASC NULLS LAST,
    CASE sort_by
      WHEN 'price_desc' THEN (SELECT COALESCE(pr.price_from, 0) FROM providers pr WHERE pr.id = scored.pid)
      ELSE NULL::numeric
    END DESC NULLS LAST,
    CASE sort_by
      WHEN 'recently_active' THEN (SELECT COALESCE(pr.last_activity_at, pr.created_at) FROM providers pr WHERE pr.id = scored.pid)
      ELSE NULL::timestamptz
    END DESC NULLS LAST,
    CASE sort_by
      WHEN 'reviews' THEN (SELECT COALESCE(pr.reviews_count, 0) FROM providers pr WHERE pr.id = scored.pid)
      ELSE NULL::integer
    END DESC NULLS LAST,
    scored.score DESC  -- Tiebreaker: always use relevance
  LIMIT page_size
  OFFSET offset_val;
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================================
-- 5. Search Suggestions Function
-- ============================================================

-- Function to get search suggestions based on partial input
CREATE OR REPLACE FUNCTION get_search_suggestions(
  query_text text,
  max_results integer DEFAULT 8
)
RETURNS TABLE(
  suggestion_text text,
  suggestion_type text,
  match_count bigint
) AS $$
BEGIN
  RETURN QUERY
  (
    -- Category name suggestions
    SELECT DISTINCT
      c.name_uk AS stext,
      'category' AS stype,
      COUNT(*) OVER(PARTITION BY c.id) AS cnt
    FROM categories c
    JOIN providers p ON p.category_id = c.id AND p.is_active = true
    WHERE c.is_active = true
      AND c.parent_id IS NOT NULL
      AND (
        c.name_uk ILIKE '%' || query_text || '%'
        OR c.name_ru ILIKE '%' || query_text || '%'
        OR c.name_de ILIKE '%' || query_text || '%'
        OR c.name_en ILIKE '%' || query_text || '%'
      )
    ORDER BY cnt DESC
    LIMIT max_results / 2
  )
  UNION ALL
  (
    -- Provider title suggestions (popular/high-rated)
    SELECT DISTINCT
      p.title AS stext,
      'provider' AS stype,
      1::bigint AS cnt
    FROM providers p
    WHERE p.is_active = true
      AND p.title ILIKE '%' || query_text || '%'
    ORDER BY p.rating DESC, p.reviews_count DESC
    LIMIT max_results / 2
  )
  UNION ALL
  (
    -- Skill suggestions
    SELECT DISTINCT
      unnest(p.skills) AS stext,
      'skill' AS stype,
      COUNT(*) AS cnt
    FROM providers p
    WHERE p.is_active = true
      AND EXISTS (
        SELECT 1 FROM unnest(p.skills) s WHERE s ILIKE '%' || query_text || '%'
      )
    GROUP BY stext
    HAVING unnest(p.skills) ILIKE '%' || query_text || '%'
    ORDER BY cnt DESC
    LIMIT max_results / 4
  )
  LIMIT max_results;
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================================
-- 6. Composite Indexes for Common Queries
-- ============================================================

-- Composite index for smart search most common pattern
CREATE INDEX IF NOT EXISTS idx_providers_active_rating
  ON providers (is_active, rating DESC) WHERE is_active = true;

-- Index for category + active providers
CREATE INDEX IF NOT EXISTS idx_providers_category_active
  ON providers (category_id, is_active) WHERE is_active = true;

-- ============================================================
-- 7. Comments
-- ============================================================

COMMENT ON COLUMN providers.skills IS 'Array of skill/tag keywords for enhanced search (e.g., carpentry, tile-work, painting)';
COMMENT ON COLUMN providers.search_vector IS 'Auto-generated tsvector for full-text search across title, description, skills, city';
COMMENT ON COLUMN providers.last_activity_at IS 'Timestamp of last provider activity (message, review, response). Auto-updated by triggers.';
COMMENT ON FUNCTION search_providers_smart IS 'Smart search with multi-factor relevance scoring: FTS, language matching, rating, recency, verification';
COMMENT ON FUNCTION get_search_suggestions IS 'Returns search suggestions for categories, providers, and skills matching partial input';
