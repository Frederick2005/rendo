-- General school metadata used by school profiles.
-- Demo markers default to false; only the synthetic test seed sets them true.
ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS district text,
  ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

-- Backfill district for all existing schools, not only synthetic demo rows.
UPDATE public.schools AS s
SET district = COALESCE(ss.settings ->> 'district', '')
FROM public.school_settings AS ss
WHERE ss.school_id = s.id
  AND (s.district IS NULL OR s.district = '');
