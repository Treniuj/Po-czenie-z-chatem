alter table public.profiles
  add column if not exists auto_pause_workout boolean not null default true;

grant select (auto_pause_workout) on public.profiles to authenticated;
grant update (auto_pause_workout) on public.profiles to authenticated;
