-- ===========================================
-- STEP 2: Add admin role and create view
-- ===========================================
-- Run this AFTER Step 1 is successful

-- Add is_admin column to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT false;

-- Create index for faster admin lookups
CREATE INDEX IF NOT EXISTS idx_users_is_admin ON users(is_admin) WHERE is_admin = true;

-- Make yourself an admin (replace with your actual email if needed)
UPDATE users SET is_admin = true WHERE email = 'sdim.sax@gmail.com';

-- Create view for pending verifications
DROP VIEW IF EXISTS pending_verifications;
CREATE VIEW pending_verifications AS
SELECT
  p.id,
  p.user_id,
  u.email,
  u.full_name,
  p.title,
  p.verification_status,
  p.gewerbe_url,
  p.id_url,
  p.verification_submitted_at,
  p.created_at
FROM providers p
JOIN users u ON u.id = p.user_id
WHERE p.verification_status = 'pending'
ORDER BY p.verification_submitted_at ASC;

-- Grant access to the view
GRANT SELECT ON pending_verifications TO authenticated;

-- RLS policy for admin access
DROP POLICY IF EXISTS "Admins can update all providers" ON providers;
CREATE POLICY "Admins can update all providers" ON providers
  FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM users WHERE users.id = auth.uid() AND users.is_admin = true)
  );

-- Verify setup
SELECT id, email, is_admin FROM users WHERE is_admin = true;
