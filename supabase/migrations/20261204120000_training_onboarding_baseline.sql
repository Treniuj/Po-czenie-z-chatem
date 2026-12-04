alter table public.profiles
  add column if not exists onboarding_completed_at timestamptz,
  add column if not exists baseline_pullup_reps smallint,
  add column if not exists baseline_pushup_reps smallint,
  add column if not exists baseline_tested_at timestamptz;

alter table public.profiles
  drop constraint if exists profiles_baseline_pullup_reps_check,
  drop constraint if exists profiles_baseline_pushup_reps_check;

alter table public.profiles
  add constraint profiles_baseline_pullup_reps_check
    check (baseline_pullup_reps is null or baseline_pullup_reps between 0 and 100),
  add constraint profiles_baseline_pushup_reps_check
    check (baseline_pushup_reps is null or baseline_pushup_reps between 0 and 100);

-- Zachowaj dotychczasowe doświadczenie obecnych użytkowników.
-- Nowe profile pozostają bez daty ukończenia i przechodzą onboarding po uzyskaniu dostępu.
update public.profiles
set onboarding_completed_at = coalesce(created_at, now())
where onboarding_completed_at is null;
