-- ============================================================
-- GOOGLE CALENDAR INTEGRATION
-- Store OAuth2 tokens for provider's Google Calendar
-- Phase 13
-- ============================================================

-- Add Google Calendar OAuth tokens to users table
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS google_calendar_token       TEXT,
  ADD COLUMN IF NOT EXISTS google_calendar_refresh_token TEXT,
  ADD COLUMN IF NOT EXISTS google_calendar_token_expiry  TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS google_calendar_connected     BOOLEAN DEFAULT false;

-- Index for quick look-up of connected users
CREATE INDEX IF NOT EXISTS idx_users_google_calendar_connected
  ON users(google_calendar_connected)
  WHERE google_calendar_connected = true;

-- Optional: table for synced busy-slots from Google Calendar
CREATE TABLE IF NOT EXISTS provider_busy_slots (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  start_at    TIMESTAMPTZ NOT NULL,
  end_at      TIMESTAMPTZ NOT NULL,
  title       TEXT,            -- event title from Google Calendar
  google_event_id TEXT,        -- Google Calendar event ID for deduplication
  created_at  TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(user_id, google_event_id)
);

CREATE INDEX IF NOT EXISTS idx_busy_slots_user_start
  ON provider_busy_slots(user_id, start_at);

-- RLS for busy_slots
ALTER TABLE provider_busy_slots ENABLE ROW LEVEL SECURITY;

-- Anyone can view busy slots (needed for booking availability display)
CREATE POLICY "Public can view busy slots"
  ON provider_busy_slots FOR SELECT
  USING (true);

-- Only own user can manage their slots
CREATE POLICY "Users manage own busy slots"
  ON provider_busy_slots FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
