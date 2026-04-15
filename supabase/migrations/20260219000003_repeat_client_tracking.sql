-- ============================================================
-- REPEAT CLIENT TRACKING
-- Adds is_first_booking flag to bookings + client analytics view
-- Phase 11.2 (Treatwell-style: 0% commission on repeat clients)
-- ============================================================

-- Add flag to bookings table
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS is_first_booking BOOLEAN;

-- Index for fast analytics queries
CREATE INDEX IF NOT EXISTS idx_bookings_is_first_booking
  ON bookings(provider_id, is_first_booking)
  WHERE status = 'completed';

-- -------------------------------------------------------
-- View: provider_client_analytics
-- Returns per-provider counts of new and repeat clients.
-- New client  = first completed booking with this provider (is_first_booking = true)
-- Repeat client = subsequent booking (is_first_booking = false)
-- -------------------------------------------------------
CREATE OR REPLACE VIEW provider_client_analytics AS
SELECT
  b.provider_id,
  COUNT(DISTINCT b.user_id) AS total_unique_clients,
  COUNT(DISTINCT CASE WHEN b.is_first_booking = true  THEN b.user_id END) AS new_clients,
  COUNT(DISTINCT CASE WHEN b.is_first_booking = false THEN b.user_id END) AS repeat_clients,
  COUNT(*) FILTER (WHERE b.status = 'completed') AS total_completed_bookings,
  COUNT(*) FILTER (WHERE b.status = 'completed' AND b.is_first_booking = false) AS repeat_bookings
FROM bookings b
WHERE b.status = 'completed'
GROUP BY b.provider_id;

-- -------------------------------------------------------
-- Function: mark_booking_first_or_repeat
-- Called during booking completion to set is_first_booking
-- -------------------------------------------------------
CREATE OR REPLACE FUNCTION mark_booking_first_or_repeat(
  p_booking_id UUID
) RETURNS VOID AS $$
DECLARE
  v_provider_id UUID;
  v_user_id     UUID;
  v_prev_count  INTEGER;
BEGIN
  -- Get booking details
  SELECT provider_id, user_id
    INTO v_provider_id, v_user_id
    FROM bookings
   WHERE id = p_booking_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Count previously completed bookings between same client and provider
  SELECT COUNT(*) INTO v_prev_count
    FROM bookings
   WHERE provider_id = v_provider_id
     AND user_id     = v_user_id
     AND status      = 'completed'
     AND id         != p_booking_id;

  -- Mark as first or repeat
  UPDATE bookings
     SET is_first_booking = (v_prev_count = 0)
   WHERE id = p_booking_id;

  -- Update repeat_clients counter in gamification if it's a repeat
  IF v_prev_count > 0 THEN
    UPDATE provider_gamification
       SET repeat_clients = COALESCE(repeat_clients, 0) + 1
      FROM providers
     WHERE providers.id = v_provider_id
       AND provider_gamification.user_id = providers.user_id;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
