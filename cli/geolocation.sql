-- ===========================================
-- GEOLOCATION - Add coordinates to providers
-- ===========================================
-- Run this in Supabase SQL Editor

-- Add latitude and longitude columns to providers
ALTER TABLE providers ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

-- Create index for geospatial queries
CREATE INDEX IF NOT EXISTS idx_providers_location ON providers(latitude, longitude);

-- Function to calculate distance between two points (Haversine formula)
CREATE OR REPLACE FUNCTION calculate_distance(
  lat1 DOUBLE PRECISION,
  lon1 DOUBLE PRECISION,
  lat2 DOUBLE PRECISION,
  lon2 DOUBLE PRECISION
) RETURNS DOUBLE PRECISION AS $$
DECLARE
  R DOUBLE PRECISION := 6371; -- Earth's radius in km
  dLat DOUBLE PRECISION;
  dLon DOUBLE PRECISION;
  a DOUBLE PRECISION;
  c DOUBLE PRECISION;
BEGIN
  dLat := radians(lat2 - lat1);
  dLon := radians(lon2 - lon1);
  a := sin(dLat/2) * sin(dLat/2) + cos(radians(lat1)) * cos(radians(lat2)) * sin(dLon/2) * sin(dLon/2);
  c := 2 * atan2(sqrt(a), sqrt(1-a));
  RETURN R * c;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to find providers within radius
CREATE OR REPLACE FUNCTION providers_within_radius(
  user_lat DOUBLE PRECISION,
  user_lon DOUBLE PRECISION,
  radius_km DOUBLE PRECISION
) RETURNS TABLE (
  id UUID,
  title TEXT,
  description TEXT,
  user_id UUID,
  category_id INT,
  city TEXT,
  price_from DECIMAL,
  price_to DECIMAL,
  rating DECIMAL,
  reviews_count INT,
  is_active BOOLEAN,
  has_gewerbe BOOLEAN,
  created_at TIMESTAMPTZ,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  distance_km DOUBLE PRECISION
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    p.title,
    p.description,
    p.user_id,
    p.category_id,
    p.city,
    p.price_from,
    p.price_to,
    p.rating,
    p.reviews_count,
    p.is_active,
    p.has_gewerbe,
    p.created_at,
    p.latitude,
    p.longitude,
    calculate_distance(user_lat, user_lon, p.latitude, p.longitude) as distance_km
  FROM providers p
  WHERE
    p.is_active = true
    AND p.latitude IS NOT NULL
    AND p.longitude IS NOT NULL
    AND calculate_distance(user_lat, user_lon, p.latitude, p.longitude) <= radius_km
  ORDER BY distance_km ASC;
END;
$$ LANGUAGE plpgsql;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION calculate_distance TO authenticated;
GRANT EXECUTE ON FUNCTION providers_within_radius TO authenticated;

-- Verify columns added
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'providers'
AND column_name IN ('latitude', 'longitude');
