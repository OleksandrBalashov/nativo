-- Add reminder tracking column to bookings
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMPTZ;

-- Index for efficient cron queries (find confirmed bookings needing reminders)
CREATE INDEX IF NOT EXISTS idx_bookings_reminder
  ON bookings(booking_date, status)
  WHERE status = 'confirmed' AND reminder_sent_at IS NULL;
