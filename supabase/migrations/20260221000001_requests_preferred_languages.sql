-- Add preferred_languages column to requests table
-- Stores an ordered array of language codes (e.g. ['uk', 'de', 'en'])
-- The array order represents priority (index 0 = most preferred)

ALTER TABLE requests ADD COLUMN IF NOT EXISTS preferred_languages text[] DEFAULT '{}';

-- GIN index for efficient filtering (array containment queries)
CREATE INDEX IF NOT EXISTS idx_requests_preferred_languages
  ON requests USING GIN(preferred_languages);
