-- Restrict user-editable profile columns and harden SECURITY DEFINER signup trigger.

-- Users may edit only profile fields exposed by the application.
-- Identity and creation timestamp are server-managed.
REVOKE INSERT, UPDATE ON TABLE public.profiles FROM authenticated;
GRANT UPDATE (
  nickname,
  active_plan_id,
  notif_workout,
  notif_progress,
  notif_expiry,
  progression_pullup_id,
  progression_pushup_id,
  progression_legs_id,
  progression_abs_id
) ON TABLE public.profiles TO authenticated;

-- The signup trigger is SECURITY DEFINER. Pin its search_path to empty and
-- schema-qualify the target table to prevent object-shadowing attacks.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  INSERT INTO public.profiles (id, nickname)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'nickname', ''), 'user_' || SUBSTR(NEW.id::text, 1, 8))
  );
  RETURN NEW;
END;
$function$;
