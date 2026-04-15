-- ===========================================
-- FIX SUPABASE STORAGE BUCKETS & POLICIES
-- ===========================================
-- Run this in Supabase SQL Editor

-- Create storage buckets if they don't exist
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('portfolios', 'portfolios', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('requests', 'requests', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('reviews', 'reviews', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('documents', 'documents', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('messages', 'messages', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('certificates', 'certificates', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('portfolio-pairs', 'portfolio-pairs', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Drop existing policies for all buckets
DO $$
DECLARE
  bucket_name TEXT;
BEGIN
  FOR bucket_name IN SELECT id FROM storage.buckets WHERE id IN ('avatars', 'portfolios', 'requests', 'reviews', 'documents', 'messages', 'certificates', 'portfolio-pairs')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Allow public read %s" ON storage.objects', bucket_name);
    EXECUTE format('DROP POLICY IF EXISTS "Allow authenticated upload %s" ON storage.objects', bucket_name);
    EXECUTE format('DROP POLICY IF EXISTS "Allow users delete own %s" ON storage.objects', bucket_name);
    EXECUTE format('DROP POLICY IF EXISTS "Public read %s" ON storage.objects', bucket_name);
    EXECUTE format('DROP POLICY IF EXISTS "Auth upload %s" ON storage.objects', bucket_name);
    EXECUTE format('DROP POLICY IF EXISTS "Auth delete %s" ON storage.objects', bucket_name);
  END LOOP;
END $$;

-- AVATARS bucket policies
CREATE POLICY "avatars_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'avatars');

CREATE POLICY "avatars_auth_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "avatars_auth_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'avatars' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "avatars_auth_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- PORTFOLIOS bucket policies
CREATE POLICY "portfolios_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'portfolios');

CREATE POLICY "portfolios_auth_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'portfolios' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "portfolios_auth_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'portfolios' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- REQUESTS bucket policies
CREATE POLICY "requests_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'requests');

CREATE POLICY "requests_auth_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'requests' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "requests_auth_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'requests' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- REVIEWS bucket policies
CREATE POLICY "reviews_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'reviews');

CREATE POLICY "reviews_auth_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'reviews' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "reviews_auth_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'reviews' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- DOCUMENTS bucket policies (private, only owner can read)
CREATE POLICY "documents_owner_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'documents' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "documents_auth_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'documents' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "documents_auth_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'documents' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- MESSAGES bucket policies
CREATE POLICY "messages_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'messages');

CREATE POLICY "messages_auth_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'messages' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "messages_auth_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'messages' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- CERTIFICATES bucket policies
CREATE POLICY "certificates_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'certificates');

CREATE POLICY "certificates_auth_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'certificates' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "certificates_auth_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'certificates' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- PORTFOLIO-PAIRS bucket policies
CREATE POLICY "portfolio_pairs_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'portfolio-pairs');

CREATE POLICY "portfolio_pairs_auth_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'portfolio-pairs' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "portfolio_pairs_auth_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'portfolio-pairs' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- Verify buckets created
SELECT id, name, public, file_size_limit FROM storage.buckets
WHERE id IN ('avatars', 'portfolios', 'requests', 'reviews', 'documents', 'messages', 'certificates', 'portfolio-pairs');

-- Verify policies
SELECT policyname, tablename, cmd
FROM pg_policies
WHERE schemaname = 'storage' AND tablename = 'objects'
ORDER BY policyname;
