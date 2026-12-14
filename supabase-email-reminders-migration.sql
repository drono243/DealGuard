-- DealGuard Automated Email Reminders & Brand Contact Suppression Migration
-- Safe and idempotent: can be run on a fresh DB or an existing DealGuard Supabase DB.
-- Does NOT alter the public.deals table columns (uses existing reminder_config JSONB + DG_META fallback).

-- 1. Email Reminder Log Table (for creator & brand email idempotency, rate caps, and audit)
CREATE TABLE IF NOT EXISTS public.email_reminder_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id UUID NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reminder_type TEXT NOT NULL CHECK (
    reminder_type IN ('payment_due_soon', 'payment_overdue', 'usage_expiring', 'follow_up')
  ),
  scheduled_for DATE NOT NULL,
  recipient_type TEXT NOT NULL DEFAULT 'creator' CHECK (recipient_type IN ('creator', 'brand')),
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'skipped', 'failed')),
  reason TEXT,
  provider_message_id TEXT,
  sent_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Upgrade existing email_reminder_log installations idempotently
ALTER TABLE public.email_reminder_log
  ADD COLUMN IF NOT EXISTS recipient_type TEXT DEFAULT 'creator';

UPDATE public.email_reminder_log
SET recipient_type = 'creator'
WHERE recipient_type IS NULL;

ALTER TABLE public.email_reminder_log
  ALTER COLUMN recipient_type SET DEFAULT 'creator',
  ALTER COLUMN recipient_type SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.email_reminder_log'::regclass
      AND conname = 'email_reminder_log_recipient_type_check'
  ) THEN
    ALTER TABLE public.email_reminder_log
      ADD CONSTRAINT email_reminder_log_recipient_type_check
      CHECK (recipient_type IN ('creator', 'brand'));
  END IF;
END $$;

-- Drop earlier 3-column unique constraints/indexes if present and replace with 4-column unique key
DO $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT c.conname
    FROM pg_constraint c
    WHERE c.conrelid = 'public.email_reminder_log'::regclass
      AND c.contype = 'u'
      AND c.conname <> 'email_reminder_log_deal_type_date_recipient_key'
  LOOP
    EXECUTE format('ALTER TABLE public.email_reminder_log DROP CONSTRAINT IF EXISTS %I', rec.conname);
  END LOOP;
END $$;

DROP INDEX IF EXISTS public.idx_email_reminder_log_unique;
DROP INDEX IF EXISTS public.email_reminder_log_deal_id_reminder_type_scheduled_for_key;

CREATE UNIQUE INDEX IF NOT EXISTS email_reminder_log_deal_type_date_recipient_key
  ON public.email_reminder_log (deal_id, reminder_type, scheduled_for, recipient_type);

CREATE INDEX IF NOT EXISTS idx_email_reminder_log_deal_recipient_sent
  ON public.email_reminder_log (deal_id, recipient_type, status, sent_at DESC);

CREATE INDEX IF NOT EXISTS idx_email_reminder_log_user_id
  ON public.email_reminder_log (user_id, created_at DESC);

ALTER TABLE public.email_reminder_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own email reminder logs" ON public.email_reminder_log;
CREATE POLICY "Users can view their own email reminder logs"
  ON public.email_reminder_log
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 2. Email Suppression Table (one-click brand unsubscribe list, service role only)
CREATE TABLE IF NOT EXISTS public.email_suppression (
  email TEXT PRIMARY KEY,
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.email_suppression ENABLE ROW LEVEL SECURITY;

-- Explicitly ensure no client access policies exist for public.email_suppression (service role only)
DROP POLICY IF EXISTS "Deny public access to email suppression" ON public.email_suppression;
