-- Phase 2.3: Guarantee and Safety (Escrow)
-- Adds escrow transactions, disputes, and verified-only request filter

-- Create escrow status enum type
DO $$ BEGIN
  CREATE TYPE escrow_status AS ENUM ('pending', 'funded', 'released', 'disputed', 'refunded', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Create dispute status enum type
DO $$ BEGIN
  CREATE TYPE dispute_status AS ENUM ('open', 'under_review', 'resolved_client', 'resolved_provider', 'resolved_split', 'closed');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Escrow transactions table
CREATE TABLE IF NOT EXISTS escrow_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid REFERENCES requests(id) ON DELETE SET NULL,
  booking_id uuid REFERENCES bookings(id) ON DELETE SET NULL,
  response_id uuid REFERENCES responses(id) ON DELETE SET NULL,
  client_id uuid NOT NULL REFERENCES users(id),
  provider_id uuid NOT NULL REFERENCES users(id),
  amount decimal(10,2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL DEFAULT 'EUR',
  status escrow_status NOT NULL DEFAULT 'pending',
  description text,
  -- Timestamps
  funded_at timestamptz,
  released_at timestamptz,
  disputed_at timestamptz,
  refunded_at timestamptz,
  cancelled_at timestamptz,
  -- Auto-release after X days if no dispute
  auto_release_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Disputes table
CREATE TABLE IF NOT EXISTS disputes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escrow_id uuid NOT NULL REFERENCES escrow_transactions(id) ON DELETE CASCADE,
  opened_by uuid NOT NULL REFERENCES users(id),
  reason text NOT NULL,
  description text,
  evidence_urls text[] DEFAULT '{}',
  status dispute_status NOT NULL DEFAULT 'open',
  resolution text,
  resolution_amount decimal(10,2),
  admin_id uuid REFERENCES users(id),
  admin_notes text,
  resolved_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Add escrow reference to bookings
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS escrow_id uuid REFERENCES escrow_transactions(id);

-- Add verified-only preference to requests
ALTER TABLE requests ADD COLUMN IF NOT EXISTS require_verified boolean DEFAULT false;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_escrow_client ON escrow_transactions (client_id);
CREATE INDEX IF NOT EXISTS idx_escrow_provider ON escrow_transactions (provider_id);
CREATE INDEX IF NOT EXISTS idx_escrow_status ON escrow_transactions (status);
CREATE INDEX IF NOT EXISTS idx_escrow_request ON escrow_transactions (request_id);
CREATE INDEX IF NOT EXISTS idx_disputes_escrow ON disputes (escrow_id);
CREATE INDEX IF NOT EXISTS idx_disputes_status ON disputes (status) WHERE status IN ('open', 'under_review');
CREATE INDEX IF NOT EXISTS idx_requests_verified ON requests (require_verified) WHERE require_verified = true;

-- Auto-update updated_at trigger for escrow
CREATE OR REPLACE FUNCTION update_escrow_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS escrow_updated_at ON escrow_transactions;
CREATE TRIGGER escrow_updated_at
  BEFORE UPDATE ON escrow_transactions
  FOR EACH ROW EXECUTE FUNCTION update_escrow_updated_at();

DROP TRIGGER IF EXISTS disputes_updated_at ON disputes;
CREATE TRIGGER disputes_updated_at
  BEFORE UPDATE ON disputes
  FOR EACH ROW EXECUTE FUNCTION update_escrow_updated_at();

-- RLS policies
ALTER TABLE escrow_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE disputes ENABLE ROW LEVEL SECURITY;

-- Escrow: visible to client and provider involved
CREATE POLICY escrow_select ON escrow_transactions FOR SELECT
  USING (auth.uid() = client_id OR auth.uid() = provider_id);

CREATE POLICY escrow_insert ON escrow_transactions FOR INSERT
  WITH CHECK (auth.uid() = client_id);

CREATE POLICY escrow_update ON escrow_transactions FOR UPDATE
  USING (auth.uid() = client_id OR auth.uid() = provider_id);

-- Disputes: visible to both parties and admins
CREATE POLICY disputes_select ON disputes FOR SELECT
  USING (
    auth.uid() = opened_by
    OR auth.uid() IN (
      SELECT client_id FROM escrow_transactions WHERE id = disputes.escrow_id
      UNION
      SELECT provider_id FROM escrow_transactions WHERE id = disputes.escrow_id
    )
  );

CREATE POLICY disputes_insert ON disputes FOR INSERT
  WITH CHECK (auth.uid() = opened_by);

CREATE POLICY disputes_update ON disputes FOR UPDATE
  USING (
    auth.uid() IN (
      SELECT client_id FROM escrow_transactions WHERE id = disputes.escrow_id
      UNION
      SELECT provider_id FROM escrow_transactions WHERE id = disputes.escrow_id
    )
  );
