-- Tighten the SECURITY DEFINER trigger function search_path.
-- All referenced objects are schema-qualified, so an empty search_path is safe.
CREATE OR REPLACE FUNCTION public.assign_beginner_rank_on_access()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF NEW.starts_at <= now() AND NEW.ends_at > now() THEN
    UPDATE public.profiles
    SET training_level = COALESCE(training_level, 'Początkujący')
    WHERE id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.assign_beginner_rank_on_access() FROM PUBLIC, anon, authenticated;
