-- ===========================================
-- FIX RLS POLICIES FOR PROVIDERS
-- ===========================================
-- Run this in Supabase SQL Editor to fix the empty providers page

-- Check if RLS is enabled
SELECT tablename, rowsecurity FROM pg_tables
WHERE schemaname = 'public' AND tablename = 'providers';

-- Drop ALL existing policies on providers
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE tablename = 'providers' AND schemaname = 'public'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON providers', pol.policyname);
    RAISE NOTICE 'Dropped policy: %', pol.policyname;
  END LOOP;
END $$;

-- Create simple permissive policy for reading
CREATE POLICY "Allow public read" ON providers
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Create policy for managing own provider profile
CREATE POLICY "Allow users to manage own provider" ON providers
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Verify policies are created
SELECT policyname, cmd, roles, qual
FROM pg_policies
WHERE tablename = 'providers' AND schemaname = 'public';

-- Test: should return all providers now
SELECT COUNT(*) as total_providers FROM providers;
SELECT id, title, city, is_active FROM providers LIMIT 5;
