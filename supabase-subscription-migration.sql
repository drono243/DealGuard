-- DealGuard Subscription System - Supabase Migration
-- Run this in your Supabase SQL Editor

-- 1. Create subscriptions table
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  razorpay_customer_id TEXT,
  razorpay_subscription_id TEXT UNIQUE,
  razorpay_plan_id TEXT,
  status TEXT NOT NULL DEFAULT 'created' CHECK (
    status IN (
      'created',
      'authenticated',
      'trialing',
      'active',
      'pending',
      'past_due',
      'halted',
      'cancelled',
      'completed',
      'expired'
    )
  ),
  trial_start TIMESTAMPTZ,
  trial_end TIMESTAMPTZ,
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  cancel_at_period_end BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Indexes for fast lookup
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON public.subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_rzp_sub_id ON public.subscriptions(razorpay_subscription_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON public.subscriptions(status);

-- 3. Idempotency tracking table for Razorpay webhooks
CREATE TABLE IF NOT EXISTS public.subscription_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  subscription_id TEXT,
  payload JSONB,
  processed_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_webhook_events_event_id ON public.subscription_webhook_events(event_id);

-- 4. Add has_used_trial column to profiles if not exists
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS has_used_trial BOOLEAN DEFAULT FALSE;

-- 5. Enable Row Level Security (RLS)
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_webhook_events ENABLE ROW LEVEL SECURITY;

-- 6. RLS Policies
-- Users can view their own subscription
DROP POLICY IF EXISTS "Users can view own subscription" ON public.subscriptions;
CREATE POLICY "Users can view own subscription"
  ON public.subscriptions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Explicitly ensure client-side INSERT, UPDATE, and DELETE are strictly DENIED for users.
-- Subscriptions and billing status must ONLY be managed server-side via Supabase Service Role.
DROP POLICY IF EXISTS "Users can update own subscription if authenticated" ON public.subscriptions;
DROP POLICY IF EXISTS "Users can insert own subscription" ON public.subscriptions;
DROP POLICY IF EXISTS "Users can delete own subscription" ON public.subscriptions;

-- 7. Trigger to keep updated_at in sync
CREATE OR REPLACE FUNCTION public.handle_subscription_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_subscription_updated ON public.subscriptions;
CREATE TRIGGER on_subscription_updated
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.handle_subscription_updated_at();

-- 8. Shared Serverless Rate Limiting Table & Atomic RPC
CREATE TABLE IF NOT EXISTS public.rate_limits (
  key TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  count INTEGER NOT NULL DEFAULT 1
);

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_key TEXT,
  p_limit INTEGER,
  p_window_ms INTEGER
)
RETURNS TABLE(allowed BOOLEAN, remaining INTEGER, retry_after_sec INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := clock_timestamp();
  v_window_interval INTERVAL := (p_window_ms || ' milliseconds')::INTERVAL;
  v_count INTEGER;
  v_window_start TIMESTAMPTZ;
  v_retry INTEGER;
BEGIN
  DELETE FROM public.rate_limits
  WHERE window_start < v_now - INTERVAL '1 hour';

  INSERT INTO public.rate_limits AS rl (key, window_start, count)
  VALUES (p_key, v_now, 1)
  ON CONFLICT (key) DO UPDATE
  SET
    count = CASE
      WHEN rl.window_start + v_window_interval <= v_now THEN 1
      ELSE rl.count + 1
    END,
    window_start = CASE
      WHEN rl.window_start + v_window_interval <= v_now THEN v_now
      ELSE rl.window_start
    END
  RETURNING rl.count, rl.window_start INTO v_count, v_window_start;

  IF v_count > p_limit THEN
    v_retry := GREATEST(1, CEIL(EXTRACT(EPOCH FROM ((v_window_start + v_window_interval) - v_now)))::INTEGER);
    RETURN QUERY SELECT FALSE, 0, v_retry;
  ELSE
    RETURN QUERY SELECT TRUE, GREATEST(0, p_limit - v_count), 0;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.check_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(TEXT, INTEGER, INTEGER) TO service_role;
