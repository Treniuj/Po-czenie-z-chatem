UPDATE public.plan_workout_exercises pwe
SET sets = 2
FROM public.plan_workouts pw, public.plans p
WHERE pwe.plan_workout_id = pw.id
  AND pw.plan_id = p.id
  AND p.name = 'Full-Body 30 min'
  AND pwe.progression_category = 'nogi'
  AND pwe.progression_offset = 0;
