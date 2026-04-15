-- ============================================================
-- SECURITY FIXES
-- Resolves Supabase Security Advisor errors:
-- 1. achievements: RLS policies exist but RLS not enabled
-- 2. provider_client_analytics: view uses SECURITY DEFINER
-- ============================================================

-- 1. Enable RLS on achievements table
--    Policy "Anyone can view achievements" already exists (from gamification migration)
--    but RLS was never enabled, making the policy ineffective.
ALTER TABLE achievements ENABLE ROW LEVEL SECURITY;

-- 2. Change provider_client_analytics view to SECURITY INVOKER
--    SECURITY DEFINER views run with owner (postgres) privileges,
--    bypassing RLS on underlying tables. SECURITY INVOKER makes
--    the view respect the calling user's RLS policies.
ALTER VIEW provider_client_analytics SET (security_invoker = on);
