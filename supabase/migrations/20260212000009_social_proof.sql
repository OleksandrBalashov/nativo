-- Phase 2.4: Social Proof
-- Google reviews import, friend recommendations, QR codes

-- Add Google Place ID to providers for review import
ALTER TABLE providers ADD COLUMN IF NOT EXISTS google_place_id text;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS google_rating numeric(2,1);
ALTER TABLE providers ADD COLUMN IF NOT EXISTS google_reviews_count integer DEFAULT 0;

-- Google imported reviews (stored locally to avoid repeated API calls)
CREATE TABLE IF NOT EXISTS google_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  google_review_id text NOT NULL,
  author_name text NOT NULL,
  author_photo_url text,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  text text,
  time timestamptz NOT NULL,
  language text,
  imported_at timestamptz DEFAULT now(),
  UNIQUE(provider_id, google_review_id)
);

-- User contacts / friend connections (for "friends recommend")
CREATE TABLE IF NOT EXISTS user_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source text NOT NULL DEFAULT 'manual', -- manual, telegram, phone
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, contact_id)
);

-- Friend recommendations view helper
CREATE TABLE IF NOT EXISTS referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL REFERENCES users(id),
  referred_id uuid NOT NULL REFERENCES users(id),
  provider_id uuid NOT NULL REFERENCES providers(id),
  message text,
  created_at timestamptz DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_google_reviews_provider ON google_reviews (provider_id);
CREATE INDEX IF NOT EXISTS idx_user_contacts_user ON user_contacts (user_id);
CREATE INDEX IF NOT EXISTS idx_user_contacts_contact ON user_contacts (contact_id);
CREATE INDEX IF NOT EXISTS idx_referrals_referred ON referrals (referred_id);
CREATE INDEX IF NOT EXISTS idx_referrals_provider ON referrals (provider_id);
CREATE INDEX IF NOT EXISTS idx_providers_google_place ON providers (google_place_id) WHERE google_place_id IS NOT NULL;

-- RLS
ALTER TABLE google_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;

-- Google reviews: public read
CREATE POLICY google_reviews_select ON google_reviews FOR SELECT USING (true);

-- User contacts: only own contacts
CREATE POLICY user_contacts_select ON user_contacts FOR SELECT
  USING (auth.uid() = user_id);
CREATE POLICY user_contacts_insert ON user_contacts FOR INSERT
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY user_contacts_delete ON user_contacts FOR DELETE
  USING (auth.uid() = user_id);

-- Referrals: visible to both parties
CREATE POLICY referrals_select ON referrals FOR SELECT
  USING (auth.uid() = referrer_id OR auth.uid() = referred_id);
CREATE POLICY referrals_insert ON referrals FOR INSERT
  WITH CHECK (auth.uid() = referrer_id);
