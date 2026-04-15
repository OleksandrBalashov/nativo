-- Update smart search to support multi-tier language matching
-- Adds native_langs, additional_langs, country_lang parameters with backward-compat defaults

CREATE OR REPLACE FUNCTION search_providers_smart(
  search_query text DEFAULT NULL,
  filter_category_id integer DEFAULT NULL,
  filter_city text DEFAULT NULL,
  filter_country text DEFAULT NULL,
  filter_language text DEFAULT NULL,
  filter_verified boolean DEFAULT NULL,
  preferred_lang text DEFAULT NULL,
  native_langs text[] DEFAULT '{}',
  additional_langs text[] DEFAULT '{}',
  country_lang text DEFAULT NULL,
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
      -- Multi-tier language bonus
      CASE
        WHEN native_langs <> '{}' AND p.languages_spoken && native_langs THEN 8.0
        WHEN additional_langs <> '{}' AND p.languages_spoken && additional_langs THEN 5.0
        WHEN country_lang IS NOT NULL AND country_lang = ANY(p.languages_spoken) THEN 3.0
        WHEN preferred_lang IS NOT NULL AND preferred_lang = ANY(p.languages_spoken) THEN 5.0
        WHEN 'en' = ANY(p.languages_spoken) THEN 1.0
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
        WHEN native_langs <> '{}' AND p.languages_spoken && native_langs THEN true
        WHEN additional_langs <> '{}' AND p.languages_spoken && additional_langs THEN true
        WHEN preferred_lang IS NOT NULL AND preferred_lang = ANY(p.languages_spoken) THEN true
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
