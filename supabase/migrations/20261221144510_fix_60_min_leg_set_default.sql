UPDATE public.plan_workout_exercises pwe
SET sets = pwe.sets_min
FROM public.plan_workouts pw, public.plans p
WHERE pwe.plan_workout_id = pw.id
  AND pw.plan_id = p.id
  AND p.name = 'Full-Body 60 min'
  AND pwe.progression_category = 'nogi'
  AND pwe.sets_min = pwe.sets_max
  AND pwe.sets <> pwe.sets_min;
