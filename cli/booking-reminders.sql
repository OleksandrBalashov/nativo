-- ===========================================
-- BOOKING REMINDERS - Add reminder tracking
-- ===========================================
-- Run this in Supabase SQL Editor

-- Add reminder tracking column to bookings
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMPTZ;

-- Index for efficient cron queries (find confirmed bookings needing reminders)
CREATE INDEX IF NOT EXISTS idx_bookings_reminder
  ON bookings(booking_date, status)
  WHERE status = 'confirmed' AND reminder_sent_at IS NULL;

-- Verify column added
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'bookings' AND column_name = 'reminder_sent_at';
