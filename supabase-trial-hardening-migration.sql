-- DealGuard Trial Hardening Migration (idempotent)
-- Enforces one immutable 7 x 24-hour (UTC) cardless free trial per user and normalized email.
-- Safe to run multiple times in the Supabase SQL Editor.

-- 1. Normalize email helper for trial deduplication
--    - Trims whitespace and lowercases
--    - Strips +suffix (e.g. name+tag@domain.com -> name@domain.com)
--    - For gmail.com / googlemail.com: strips dots in local part and normalizes domain to gmail.com
CREATE OR REPLACE FUNCTION public.normalize_trial_email(p_email TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_clean TEXT;
  v_local TEXT;
  v_domain TEXT;
  v_plus_pos INTEGER;
BEGIN
  IF p_email IS NULL THEN
    RETURN '';
  END IF;

  v_clean := lower(btrim(p_email));
  IF position('@' IN v_clean) = 0 THEN
    RETURN v_clean;
  END IF;

  v_local := split_part(v_clean, '@', 1);
  v_domain := split_part(v_clean, '@', 2);

  v_plus_pos := position('+' IN v_local);
  IF v_plus_pos > 0 THEN
    v_local := substring(v_local FROM 1 FOR v_plus_pos - 1);
  END IF;

  IF v_domain = 'gmail.com' OR v_domain = 'googlemail.com' THEN
    v_local := replace(v_local, '.', '');
    v_domain := 'gmail.com';
  END IF;

  RETURN v_local || '@' || v_domain;
END;
$$;

-- 2. Durable trial_claims ledger
--    Intentionally NO foreign key ON DELETE CASCADE to auth.users so deleting and
--    re-registering an account cannot erase a prior free trial claim.
CREATE TABLE IF NOT EXISTS public.trial_claims (
  user_id UUID PRIMARY KEY,
  email_normalized TEXT NOT NULL UNIQUE,
  claimed_at TIMESTAMPTZ NOT NULL,
  trial_end TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_trial_claims_email_normalized
  ON public.trial_claims(email_normalized);

-- RLS enabled with NO client policies (service role only)
ALTER TABLE public.trial_claims ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.trial_claims FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.trial_claims TO service_role;

-- 3. Trigger to make trial_start and trial_end immutable once set on public.subscriptions
CREATE OR REPLACE FUNCTION public.prevent_trial_date_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.trial_start IS NOT NULL AND NEW.trial_start IS DISTINCT FROM OLD.trial_start THEN
    RAISE EXCEPTION 'trial_start is immutable once set and cannot be modified or cleared'
      USING ERRCODE = '22023';
  END IF;

  IF OLD.trial_end IS NOT NULL AND NEW.trial_end IS DISTINCT FROM OLD.trial_end THEN
    RAISE EXCEPTION 'trial_end is immutable once set and cannot be modified or cleared'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_subscriptions_prevent_trial_mutation ON public.subscriptions;
CREATE TRIGGER on_subscriptions_prevent_trial_mutation
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_trial_date_mutation();

-- 4. Backfill existing trial users (idempotent; preserves earliest trial claim per email)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'subscriptions'
  ) THEN
    INSERT INTO public.trial_claims (user_id, email_normalized, claimed_at, trial_end)
    SELECT
      s.user_id,
      CASE
        WHEN u.email IS NOT NULL AND btrim(u.email) <> '' THEN public.normalize_trial_email(u.email)
        ELSE 'unknown+' || s.user_id::text || '@invalid.local'
      END AS email_normalized,
      COALESCE(s.trial_start, s.created_at, now()) AS claimed_at,
      COALESCE(s.trial_end, COALESCE(s.trial_start, s.created_at, now()) + INTERVAL '168 hours') AS trial_end
    FROM public.subscriptions s
    LEFT JOIN auth.users u ON u.id = s.user_id
    WHERE s.trial_start IS NOT NULL OR s.trial_end IS NOT NULL
    ORDER BY COALESCE(s.trial_start, s.created_at, now()) ASC
    ON CONFLICT DO NOTHING;
  END IF;
END;
$$;
