-- Add missing storage buckets: certificates and portfolio-pairs

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('certificates', 'certificates', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('portfolio-pairs', 'portfolio-pairs', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- CERTIFICATES bucket policies
DROP POLICY IF EXISTS "certificates_public_read" ON storage.objects;
CREATE POLICY "certificates_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'certificates');

DROP POLICY IF EXISTS "certificates_auth_upload" ON storage.objects;
CREATE POLICY "certificates_auth_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'certificates' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "certificates_auth_delete" ON storage.objects;
CREATE POLICY "certificates_auth_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'certificates' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- PORTFOLIO-PAIRS bucket policies
DROP POLICY IF EXISTS "portfolio_pairs_public_read" ON storage.objects;
CREATE POLICY "portfolio_pairs_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'portfolio-pairs');

DROP POLICY IF EXISTS "portfolio_pairs_auth_upload" ON storage.objects;
CREATE POLICY "portfolio_pairs_auth_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'portfolio-pairs' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "portfolio_pairs_auth_delete" ON storage.objects;
CREATE POLICY "portfolio_pairs_auth_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'portfolio-pairs' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );
