alter table public.profiles
  add column if not exists baseline_core_exercise_id uuid,
  add column if not exists baseline_core_reps smallint;

alter table public.profiles
  drop constraint if exists profiles_baseline_core_reps_check,
  add constraint profiles_baseline_core_reps_check
    check (baseline_core_reps is null or baseline_core_reps between 0 and 100);

grant update (
  baseline_core_exercise_id,
  baseline_core_reps
) on table public.profiles to authenticated;
