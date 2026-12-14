-- Ranga jest przyznawana dopiero po uzyskaniu aktywnego dostępu.
ALTER TABLE public.profiles
  ALTER COLUMN training_level DROP NOT NULL,
  ALTER COLUMN training_level DROP DEFAULT;

-- Aktywne okresy dostępu nadają rangę początkującego.
UPDATE public.profiles p
SET training_level = 'Początkujący'
WHERE EXISTS (
  SELECT 1
  FROM public.access_periods a
  WHERE a.user_id = p.id
    AND a.starts_at <= now()
    AND a.ends_at > now()
);

-- Konta bez aktywnego dostępu nie mają jeszcze rangi.
UPDATE public.profiles p
SET training_level = NULL
WHERE NOT EXISTS (
  SELECT 1
  FROM public.access_periods a
  WHERE a.user_id = p.id
    AND a.starts_at <= now()
    AND a.ends_at > now()
);

-- Każde późniejsze nadanie aktywnego dostępu automatycznie nadaje rangę.
CREATE OR REPLACE FUNCTION public.assign_beginner_rank_on_access()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.starts_at <= now() AND NEW.ends_at > now() THEN
    UPDATE public.profiles
    SET training_level = COALESCE(training_level, 'Początkujący')
    WHERE id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_assign_beginner_rank_on_access ON public.access_periods;
CREATE TRIGGER trg_assign_beginner_rank_on_access
AFTER INSERT OR UPDATE OF starts_at, ends_at
ON public.access_periods
FOR EACH ROW
EXECUTE FUNCTION public.assign_beginner_rank_on_access();

COMMENT ON COLUMN public.profiles.training_level IS
  'Ranga treningowa nadawana po uzyskaniu aktywnego dostępu; NULL oznacza brak przyznanej rangi.';
