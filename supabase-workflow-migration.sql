-- DealGuard Optional Workflow Columns Migration
-- Safe to run on an existing DealGuard Supabase database.
-- Note: DealGuard also maintains backwards-compatible lifecycle metadata inside deal notes
-- so existing deployments never fail before this migration is applied.

ALTER TABLE public.deals
  ADD COLUMN IF NOT EXISTS workflow_stage TEXT DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS reminder_config JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS history_log JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS closure_outcome TEXT,
  ADD COLUMN IF NOT EXISTS renewed_from_deal_id UUID REFERENCES public.deals(id) ON DELETE SET NULL;
