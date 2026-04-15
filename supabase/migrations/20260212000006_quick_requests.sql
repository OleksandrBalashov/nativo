-- Phase 2.1: Quick Request System
-- Adds is_quick flag for streamlined 4-field requests
-- Adds quick response capability for providers

-- Mark requests as "quick" (simplified form)
ALTER TABLE requests ADD COLUMN IF NOT EXISTS is_quick boolean DEFAULT false;

-- Index for filtering quick requests
CREATE INDEX IF NOT EXISTS idx_requests_is_quick ON requests (is_quick) WHERE is_quick = true;
