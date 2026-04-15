-- Phase 2.2: Price Orientation
-- Creates a view for average prices by category and city

-- Materialized view for fast price statistics
CREATE MATERIALIZED VIEW IF NOT EXISTS category_price_stats AS
SELECT
  p.category_id,
  p.city,
  c.slug AS category_slug,
  c.name_uk AS category_name,
  c.icon AS category_icon,
  COUNT(*) AS provider_count,
  ROUND(AVG(p.price_from)::numeric, 2) AS avg_price_from,
  ROUND(AVG(p.price_to)::numeric, 2) AS avg_price_to,
  MIN(p.price_from) AS min_price,
  MAX(p.price_to) AS max_price,
  PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY p.price_from) AS median_price
FROM providers p
JOIN categories c ON c.id = p.category_id
WHERE p.is_active = true
  AND p.price_from IS NOT NULL
  AND p.price_from > 0
GROUP BY p.category_id, p.city, c.slug, c.name_uk, c.icon;

-- Index for fast lookups
CREATE UNIQUE INDEX IF NOT EXISTS idx_category_price_stats_cat_city
  ON category_price_stats (category_id, city);

CREATE INDEX IF NOT EXISTS idx_category_price_stats_slug
  ON category_price_stats (category_slug);

-- Function to refresh the price stats (can be called periodically)
CREATE OR REPLACE FUNCTION refresh_category_price_stats()
RETURNS void AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY category_price_stats;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
