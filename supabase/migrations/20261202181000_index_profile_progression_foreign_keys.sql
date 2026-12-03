-- Add covering indexes for the four progression foreign keys on profiles.
-- Safe additive change: preserves all existing rows and constraints.
create index if not exists profiles_progression_pullup_id_idx
  on public.profiles (progression_pullup_id);

create index if not exists profiles_progression_pushup_id_idx
  on public.profiles (progression_pushup_id);

create index if not exists profiles_progression_legs_id_idx
  on public.profiles (progression_legs_id);

create index if not exists profiles_progression_abs_id_idx
  on public.profiles (progression_abs_id);
