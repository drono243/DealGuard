-- DealGuard: Protect profiles.has_used_trial from client-side tampering
-- Idempotent migration — safe to run multiple times.

-- Ensure the column exists before attaching the trigger.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS has_used_trial BOOLEAN DEFAULT FALSE;

CREATE OR REPLACE FUNCTION public.protect_profile_has_used_trial()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF COALESCE(NEW.has_used_trial, FALSE) = TRUE
       AND COALESCE(auth.role(), '') <> 'service_role' THEN
      RAISE EXCEPTION 'Only service_role may set profiles.has_used_trial to true on insert'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.has_used_trial IS DISTINCT FROM OLD.has_used_trial
       AND COALESCE(auth.role(), '') <> 'service_role' THEN
      RAISE EXCEPTION 'Only service_role may modify profiles.has_used_trial'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_profiles_protect_has_used_trial ON public.profiles;

CREATE TRIGGER on_profiles_protect_has_used_trial
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_has_used_trial();
