
-- Remove overlapping FOR ALL policies. Their SELECT branches were already
-- covered by dedicated SELECT policies. Preserve the same write predicates
-- by splitting ALL into INSERT, UPDATE and DELETE.
DO $$
DECLARE
  t text;
  p text;
  admin_tables text[] := ARRAY[
    'access_periods','categories','content_items','exercise_links','exercises',
    'plan_workout_exercises','plan_workouts','plans','profiles','purchases'
  ];
  self_tables text[] := ARRAY[
    'goals','user_exercise_choices','user_substitutions','workout_sets','workouts'
  ];
BEGIN
  FOREACH t IN ARRAY admin_tables LOOP
    p := CASE t
      WHEN 'access_periods' THEN 'access_admin'
      WHEN 'categories' THEN 'categories_admin'
      WHEN 'content_items' THEN 'content_admin'
      WHEN 'exercise_links' THEN 'links_admin'
      WHEN 'exercises' THEN 'exercises_admin'
      WHEN 'plan_workout_exercises' THEN 'pwe_admin'
      WHEN 'plan_workouts' THEN 'pw_admin'
      WHEN 'plans' THEN 'plans_admin'
      WHEN 'profiles' THEN 'profiles_admin'
      WHEN 'purchases' THEN 'purchases_admin'
    END;
    EXECUTE format('DROP POLICY %I ON public.%I', p, t);

    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_admin()))',
      p || '_insert', t
    );

    IF t = 'profiles' THEN
      -- The former admin ALL and self UPDATE policies were permissive ORs.
      -- Keep exactly that effective predicate in one UPDATE policy.
      DROP POLICY profiles_update ON public.profiles;
      CREATE POLICY profiles_update ON public.profiles
        FOR UPDATE TO authenticated
        USING ((id = (SELECT auth.uid())) OR (SELECT private.is_admin()))
        WITH CHECK ((id = (SELECT auth.uid())) OR (SELECT private.is_admin()));
    ELSE
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING ((SELECT private.is_admin())) WITH CHECK ((SELECT private.is_admin()))',
        p || '_update', t
      );
    END IF;

    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING ((SELECT private.is_admin()))',
      p || '_delete', t
    );
  END LOOP;

  FOREACH t IN ARRAY self_tables LOOP
    p := CASE t
      WHEN 'goals' THEN 'goals_write'
      WHEN 'user_exercise_choices' THEN 'user_exercise_choices_write'
      WHEN 'user_substitutions' THEN 'subs_write'
      WHEN 'workout_sets' THEN 'sets_write'
      WHEN 'workouts' THEN 'workouts_write'
    END;

    -- Capture the exact current USING and WITH CHECK expressions before drop.
    -- Explicit definitions below mirror the inspected live policies.
    EXECUTE format('DROP POLICY %I ON public.%I', p, t);

    IF t = 'goals' THEN
      CREATE POLICY goals_insert ON public.goals FOR INSERT TO authenticated
        WITH CHECK ((user_id = (SELECT auth.uid())) AND (SELECT private.has_access()));
      CREATE POLICY goals_update ON public.goals FOR UPDATE TO authenticated
        USING ((user_id = (SELECT auth.uid())) AND (SELECT private.has_access()))
        WITH CHECK ((user_id = (SELECT auth.uid())) AND (SELECT private.has_access()));
      CREATE POLICY goals_delete ON public.goals FOR DELETE TO authenticated
        USING ((user_id = (SELECT auth.uid())) AND (SELECT private.has_access()));
    ELSIF t = 'user_exercise_choices' THEN
      CREATE POLICY user_exercise_choices_insert ON public.user_exercise_choices FOR INSERT TO authenticated
        WITH CHECK ((user_id = (SELECT auth.uid())) AND (SELECT private.has_access()));
      CREATE POLICY user_exercise_choices_update ON public.user_exercise_choices FOR UPDATE TO authenticated
        USING ((user_id = (SELECT auth.uid())) AND (SELECT private.has_access()))
        WITH CHECK ((user_id = (SELECT auth.uid())) AND (SELECT private.has_access()));
      CREATE POLICY user_exercise_choices_delete ON public.user_exercise_choices FOR DELETE TO authenticated
        USING ((user_id = (SELECT auth.uid())) AND (SELECT private.has_access()));
    ELSIF t = 'user_substitutions' THEN
      CREATE POLICY subs_insert ON public.user_substitutions FOR INSERT TO authenticated
        WITH CHECK ((user_id = (SELECT auth.uid())) AND (SELECT private.has_access()));
      CREATE POLICY subs_update ON public.user_substitutions FOR UPDATE TO authenticated
        USING ((user_id = (SELECT auth.uid())) AND (SELECT private.has_access()))
        WITH CHECK ((user_id = (SELECT auth.uid())) AND (SELECT private.has_access()));
      CREATE POLICY subs_delete ON public.user_substitutions FOR DELETE TO authenticated
        USING ((user_id = (SELECT auth.uid())) AND (SELECT private.has_access()));
    ELSIF t = 'workout_sets' THEN
      CREATE POLICY sets_insert ON public.workout_sets FOR INSERT TO authenticated
        WITH CHECK (
          (SELECT private.has_access()) AND EXISTS (
            SELECT 1 FROM public.workouts w
            WHERE w.id = workout_sets.workout_id AND w.user_id = (SELECT auth.uid())
          )
        );
      CREATE POLICY sets_update ON public.workout_sets FOR UPDATE TO authenticated
        USING (
          (SELECT private.has_access()) AND EXISTS (
            SELECT 1 FROM public.workouts w
            WHERE w.id = workout_sets.workout_id AND w.user_id = (SELECT auth.uid())
          )
        )
        WITH CHECK (
          (SELECT private.has_access()) AND EXISTS (
            SELECT 1 FROM public.workouts w
            WHERE w.id = workout_sets.workout_id AND w.user_id = (SELECT auth.uid())
          )
        );
      CREATE POLICY sets_delete ON public.workout_sets FOR DELETE TO authenticated
        USING (
          (SELECT private.has_access()) AND EXISTS (
            SELECT 1 FROM public.workouts w
            WHERE w.id = workout_sets.workout_id AND w.user_id = (SELECT auth.uid())
          )
        );
    ELSIF t = 'workouts' THEN
      CREATE POLICY workouts_insert ON public.workouts FOR INSERT TO authenticated
        WITH CHECK ((user_id = (SELECT auth.uid())) AND (SELECT private.has_access()));
      CREATE POLICY workouts_update ON public.workouts FOR UPDATE TO authenticated
        USING ((user_id = (SELECT auth.uid())) AND (SELECT private.has_access()))
        WITH CHECK ((user_id = (SELECT auth.uid())) AND (SELECT private.has_access()));
      CREATE POLICY workouts_delete ON public.workouts FOR DELETE TO authenticated
        USING ((user_id = (SELECT auth.uid())) AND (SELECT private.has_access()));
    END IF;
  END LOOP;
END $$;
