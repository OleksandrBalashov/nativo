-- Security Advisor remediation for project obrsuzbzyrdjdqqsynaz
-- Fixes:
-- 1) Enable RLS and restore policies on critical public tables.
-- 2) Ensure pending_verifications view runs with security_invoker.

DO $do$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'pending_verifications'
      AND c.relkind = 'v'
  ) THEN
    EXECUTE 'ALTER VIEW public.pending_verifications SET (security_invoker = true)';
  END IF;
END $do$;

ALTER TABLE IF EXISTS public.provider_portfolio_pairs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.promoted_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.response_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.escrow_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.disputes ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.google_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.user_contacts ENABLE ROW LEVEL SECURITY;

DO $do$
BEGIN
  IF to_regclass('public.provider_portfolio_pairs') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS portfolio_pairs_select ON public.provider_portfolio_pairs';
    EXECUTE 'DROP POLICY IF EXISTS portfolio_pairs_insert ON public.provider_portfolio_pairs';
    EXECUTE 'DROP POLICY IF EXISTS portfolio_pairs_update ON public.provider_portfolio_pairs';
    EXECUTE 'DROP POLICY IF EXISTS portfolio_pairs_delete ON public.provider_portfolio_pairs';

    EXECUTE 'CREATE POLICY portfolio_pairs_select ON public.provider_portfolio_pairs FOR SELECT USING (true)';
    EXECUTE $$
      CREATE POLICY portfolio_pairs_insert ON public.provider_portfolio_pairs
      FOR INSERT WITH CHECK (
        provider_id IN (SELECT id FROM public.providers WHERE user_id = auth.uid())
      )
    $$;
    EXECUTE $$
      CREATE POLICY portfolio_pairs_update ON public.provider_portfolio_pairs
      FOR UPDATE USING (
        provider_id IN (SELECT id FROM public.providers WHERE user_id = auth.uid())
      )
    $$;
    EXECUTE $$
      CREATE POLICY portfolio_pairs_delete ON public.provider_portfolio_pairs
      FOR DELETE USING (
        provider_id IN (SELECT id FROM public.providers WHERE user_id = auth.uid())
      )
    $$;
  END IF;
END $do$;

DO $do$
BEGIN
  IF to_regclass('public.referrals') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS referrals_select ON public.referrals';
    EXECUTE 'DROP POLICY IF EXISTS referrals_insert ON public.referrals';
    EXECUTE 'DROP POLICY IF EXISTS "Users can view own referrals" ON public.referrals';

    EXECUTE 'CREATE POLICY referrals_select ON public.referrals FOR SELECT USING (auth.uid() = referrer_id OR auth.uid() = referred_id)';
    EXECUTE 'CREATE POLICY referrals_insert ON public.referrals FOR INSERT WITH CHECK (auth.uid() = referrer_id)';
  END IF;
END $do$;

DO $do$
BEGIN
  IF to_regclass('public.promoted_listings') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS "Provider owners can view promoted listings" ON public.promoted_listings';
    EXECUTE 'DROP POLICY IF EXISTS "Provider owners can manage promoted listings" ON public.promoted_listings';
    EXECUTE 'DROP POLICY IF EXISTS "Promoted listings are publicly readable" ON public.promoted_listings';
    EXECUTE 'DROP POLICY IF EXISTS "Providers can manage their promotions" ON public.promoted_listings';

    EXECUTE $$
      CREATE POLICY "Provider owners can view promoted listings"
      ON public.promoted_listings FOR SELECT
      USING (provider_id IN (SELECT id FROM public.providers WHERE user_id = auth.uid()))
    $$;
    EXECUTE $$
      CREATE POLICY "Provider owners can manage promoted listings"
      ON public.promoted_listings FOR ALL
      USING (provider_id IN (SELECT id FROM public.providers WHERE user_id = auth.uid()))
    $$;
  END IF;
END $do$;

DO $do$
BEGIN
  IF to_regclass('public.response_limits') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS "Provider owners can view response limits" ON public.response_limits';
    EXECUTE 'DROP POLICY IF EXISTS "Providers can view their response limits" ON public.response_limits';

    EXECUTE $$
      CREATE POLICY "Provider owners can view response limits"
      ON public.response_limits FOR SELECT
      USING (provider_id IN (SELECT id FROM public.providers WHERE user_id = auth.uid()))
    $$;
  END IF;
END $do$;

DO $do$
BEGIN
  IF to_regclass('public.escrow_transactions') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS escrow_select ON public.escrow_transactions';
    EXECUTE 'DROP POLICY IF EXISTS escrow_insert ON public.escrow_transactions';
    EXECUTE 'DROP POLICY IF EXISTS escrow_update ON public.escrow_transactions';
    EXECUTE 'DROP POLICY IF EXISTS "Escrow parties can view transactions" ON public.escrow_transactions';
    EXECUTE 'DROP POLICY IF EXISTS "Clients can create escrow transactions" ON public.escrow_transactions';
    EXECUTE 'DROP POLICY IF EXISTS "Escrow parties can update transactions" ON public.escrow_transactions';

    EXECUTE 'CREATE POLICY escrow_select ON public.escrow_transactions FOR SELECT USING (auth.uid() = client_id OR auth.uid() = provider_id)';
    EXECUTE 'CREATE POLICY escrow_insert ON public.escrow_transactions FOR INSERT WITH CHECK (auth.uid() = client_id)';
    EXECUTE 'CREATE POLICY escrow_update ON public.escrow_transactions FOR UPDATE USING (auth.uid() = client_id OR auth.uid() = provider_id)';
  END IF;
END $do$;

DO $do$
BEGIN
  IF to_regclass('public.disputes') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS disputes_select ON public.disputes';
    EXECUTE 'DROP POLICY IF EXISTS disputes_insert ON public.disputes';
    EXECUTE 'DROP POLICY IF EXISTS disputes_update ON public.disputes';
    EXECUTE 'DROP POLICY IF EXISTS "Dispute parties can view disputes" ON public.disputes';
    EXECUTE 'DROP POLICY IF EXISTS "Parties can create disputes" ON public.disputes';
    EXECUTE 'DROP POLICY IF EXISTS "Admins can manage disputes" ON public.disputes';

    EXECUTE $$
      CREATE POLICY disputes_select ON public.disputes FOR SELECT
      USING (
        auth.uid() = opened_by
        OR auth.uid() IN (
          SELECT client_id FROM public.escrow_transactions WHERE id = public.disputes.escrow_id
          UNION
          SELECT provider_id FROM public.escrow_transactions WHERE id = public.disputes.escrow_id
        )
      )
    $$;
    EXECUTE 'CREATE POLICY disputes_insert ON public.disputes FOR INSERT WITH CHECK (auth.uid() = opened_by)';
    EXECUTE $$
      CREATE POLICY disputes_update ON public.disputes FOR UPDATE
      USING (
        auth.uid() IN (
          SELECT client_id FROM public.escrow_transactions WHERE id = public.disputes.escrow_id
          UNION
          SELECT provider_id FROM public.escrow_transactions WHERE id = public.disputes.escrow_id
        )
      )
    $$;
  END IF;
END $do$;

DO $do$
BEGIN
  IF to_regclass('public.google_reviews') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS google_reviews_select ON public.google_reviews';
    EXECUTE 'DROP POLICY IF EXISTS "Google reviews are publicly readable" ON public.google_reviews';

    EXECUTE 'CREATE POLICY google_reviews_select ON public.google_reviews FOR SELECT USING (true)';
  END IF;
END $do$;

DO $do$
BEGIN
  IF to_regclass('public.user_contacts') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS user_contacts_select ON public.user_contacts';
    EXECUTE 'DROP POLICY IF EXISTS user_contacts_insert ON public.user_contacts';
    EXECUTE 'DROP POLICY IF EXISTS user_contacts_delete ON public.user_contacts';
    EXECUTE 'DROP POLICY IF EXISTS "Users can manage their contacts" ON public.user_contacts';

    EXECUTE 'CREATE POLICY user_contacts_select ON public.user_contacts FOR SELECT USING (auth.uid() = user_id)';
    EXECUTE 'CREATE POLICY user_contacts_insert ON public.user_contacts FOR INSERT WITH CHECK (auth.uid() = user_id)';
    EXECUTE 'CREATE POLICY user_contacts_delete ON public.user_contacts FOR DELETE USING (auth.uid() = user_id)';
  END IF;
END $do$;
