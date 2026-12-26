-- Allow no-access users to read only plan/exercise metadata attached to their own workouts.
-- Existing has_access() write policies continue to guard all mutations.
CREATE OR REPLACE FUNCTION private.can_view_owned_plan_workout(target_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $function$
 SELECT EXISTS (SELECT 1 FROM public.workouts w WHERE w.user_id=(SELECT auth.uid()) AND w.plan_workout_id=target_id);
$function$;
CREATE OR REPLACE FUNCTION private.can_view_owned_plan(target_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $function$
 SELECT EXISTS (SELECT 1 FROM public.workouts w JOIN public.plan_workouts pw ON pw.id=w.plan_workout_id WHERE w.user_id=(SELECT auth.uid()) AND pw.plan_id=target_id);
$function$;
CREATE OR REPLACE FUNCTION private.can_view_owned_exercise(target_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $function$
 SELECT EXISTS (SELECT 1 FROM public.workout_sets ws JOIN public.workouts w ON w.id=ws.workout_id WHERE w.user_id=(SELECT auth.uid()) AND ws.exercise_id=target_id)
 OR EXISTS (SELECT 1 FROM public.plan_workout_exercises pwe JOIN public.workouts w ON w.plan_workout_id=pwe.plan_workout_id WHERE w.user_id=(SELECT auth.uid()) AND pwe.exercise_id=target_id)
 OR EXISTS (SELECT 1 FROM public.goals g WHERE g.user_id=(SELECT auth.uid()) AND g.exercise_id=target_id);
$function$;
REVOKE ALL ON FUNCTION private.can_view_owned_plan_workout(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.can_view_owned_plan(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.can_view_owned_exercise(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.can_view_owned_plan_workout(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.can_view_owned_plan(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.can_view_owned_exercise(uuid) TO authenticated, service_role;
DROP POLICY IF EXISTS plans_select ON public.plans;
CREATE POLICY plans_select ON public.plans FOR SELECT USING ((published AND (SELECT private.has_access())) OR (SELECT private.is_admin()) OR (SELECT private.can_view_owned_plan(id)));
DROP POLICY IF EXISTS pw_select ON public.plan_workouts;
CREATE POLICY pw_select ON public.plan_workouts FOR SELECT USING ((SELECT private.has_access()) OR (SELECT private.is_admin()) OR (SELECT private.can_view_owned_plan_workout(id)));
DROP POLICY IF EXISTS pwe_select ON public.plan_workout_exercises;
CREATE POLICY pwe_select ON public.plan_workout_exercises FOR SELECT USING ((SELECT private.has_access()) OR (SELECT private.is_admin()) OR EXISTS (SELECT 1 FROM public.workouts w WHERE w.user_id=(SELECT auth.uid()) AND w.plan_workout_id=plan_workout_exercises.plan_workout_id));
DROP POLICY IF EXISTS exercises_select ON public.exercises;
CREATE POLICY exercises_select ON public.exercises FOR SELECT USING ((published AND (SELECT private.has_access())) OR (SELECT private.is_admin()) OR (SELECT private.can_view_owned_exercise(id)));
CREATE OR REPLACE FUNCTION private.guard_paid_profile_changes()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
BEGIN
 IF NOT (SELECT private.has_access()) AND NOT (SELECT private.is_admin()) AND (
  NEW.active_plan_id IS DISTINCT FROM OLD.active_plan_id OR
  NEW.progression_pullup_id IS DISTINCT FROM OLD.progression_pullup_id OR
  NEW.progression_pushup_id IS DISTINCT FROM OLD.progression_pushup_id OR
  NEW.progression_legs_id IS DISTINCT FROM OLD.progression_legs_id OR
  NEW.progression_abs_id IS DISTINCT FROM OLD.progression_abs_id
 ) THEN RAISE EXCEPTION 'Aktywny dostęp jest wymagany do zmiany planu lub progresji.' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS guard_paid_profile_changes ON public.profiles;
CREATE TRIGGER guard_paid_profile_changes BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION private.guard_paid_profile_changes();
