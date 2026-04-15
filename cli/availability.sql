-- ===========================================
-- PROVIDER AVAILABILITY CALENDAR
-- ===========================================
-- Run this in Supabase SQL Editor

-- Create availability table
CREATE TABLE IF NOT EXISTS provider_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  is_available BOOLEAN DEFAULT true,
  time_slots JSONB DEFAULT '[]'::jsonb,  -- Array of {start: "09:00", end: "12:00"}
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(provider_id, date)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_availability_provider ON provider_availability(provider_id);
CREATE INDEX IF NOT EXISTS idx_availability_date ON provider_availability(date);
CREATE INDEX IF NOT EXISTS idx_availability_provider_date ON provider_availability(provider_id, date);

-- Enable RLS
ALTER TABLE provider_availability ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Anyone can view availability
CREATE POLICY "Public can view availability" ON provider_availability
  FOR SELECT TO public
  USING (true);

-- Providers can manage their own availability
CREATE POLICY "Providers can insert own availability" ON provider_availability
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM providers
      WHERE providers.id = provider_availability.provider_id
      AND providers.user_id = auth.uid()
    )
  );

CREATE POLICY "Providers can update own availability" ON provider_availability
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM providers
      WHERE providers.id = provider_availability.provider_id
      AND providers.user_id = auth.uid()
    )
  );

CREATE POLICY "Providers can delete own availability" ON provider_availability
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM providers
      WHERE providers.id = provider_availability.provider_id
      AND providers.user_id = auth.uid()
    )
  );

-- Add working_hours column to providers table
ALTER TABLE providers ADD COLUMN IF NOT EXISTS working_hours JSONB DEFAULT '{
  "monday": {"start": "09:00", "end": "18:00", "enabled": true},
  "tuesday": {"start": "09:00", "end": "18:00", "enabled": true},
  "wednesday": {"start": "09:00", "end": "18:00", "enabled": true},
  "thursday": {"start": "09:00", "end": "18:00", "enabled": true},
  "friday": {"start": "09:00", "end": "18:00", "enabled": true},
  "saturday": {"start": "10:00", "end": "15:00", "enabled": false},
  "sunday": {"start": null, "end": null, "enabled": false}
}'::jsonb;

-- Verify tables
SELECT * FROM provider_availability LIMIT 5;
