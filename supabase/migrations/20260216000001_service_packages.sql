-- ============================================================
-- SERVICE PACKAGES: Fixed-price offerings (Basic/Standard/Premium)
-- Allows providers to offer predefined packages like Fiverr/Thumbtack
-- ============================================================

CREATE TABLE IF NOT EXISTS service_packages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  tier TEXT NOT NULL CHECK (tier IN ('basic', 'standard', 'premium')),
  title TEXT NOT NULL,
  description TEXT,
  price NUMERIC(10,2) NOT NULL CHECK (price > 0),
  currency TEXT DEFAULT 'EUR' NOT NULL,
  delivery_time TEXT, -- e.g. "1-2 days", "1 week"
  features TEXT[] DEFAULT '{}' NOT NULL,
  is_active BOOLEAN DEFAULT true NOT NULL,
  sort_order INTEGER DEFAULT 0 NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(provider_id, tier)
);

CREATE INDEX IF NOT EXISTS idx_service_packages_provider_id ON service_packages(provider_id);
CREATE INDEX IF NOT EXISTS idx_service_packages_is_active ON service_packages(is_active);

-- RLS Policies
ALTER TABLE service_packages ENABLE ROW LEVEL SECURITY;

-- Anyone can view active packages
CREATE POLICY "Anyone can view active packages"
  ON service_packages FOR SELECT
  USING (is_active = true);

-- Providers can manage their own packages
CREATE POLICY "Providers can insert own packages"
  ON service_packages FOR INSERT
  WITH CHECK (
    provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid())
  );

CREATE POLICY "Providers can update own packages"
  ON service_packages FOR UPDATE
  USING (
    provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid())
  );

CREATE POLICY "Providers can delete own packages"
  ON service_packages FOR DELETE
  USING (
    provider_id IN (SELECT id FROM providers WHERE user_id = auth.uid())
  );

-- Updated_at trigger
CREATE OR REPLACE FUNCTION update_service_packages_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_service_packages_updated_at
  BEFORE UPDATE ON service_packages
  FOR EACH ROW
  EXECUTE FUNCTION update_service_packages_updated_at();
