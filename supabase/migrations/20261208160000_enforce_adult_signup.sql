-- Enforce the 18+ registration rule at the database boundary.
-- The submitted date of birth is checked during account creation and then removed
-- from user metadata so it is not retained in the user's profile or auth metadata.

create or replace function public.enforce_adult_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  submitted_birth_date date;
begin
  if coalesce(new.raw_user_meta_data ->> 'adult_confirmed', 'false') <> 'true' then
    raise exception 'Tren!uj jest dostępne wyłącznie dla osób pełnoletnich.'
      using errcode = '22023';
  end if;

  begin
    submitted_birth_date := nullif(new.raw_user_meta_data ->> 'birth_date', '')::date;
  exception when others then
    raise exception 'Podaj poprawną datę urodzenia.' using errcode = '22023';
  end;

  if submitted_birth_date is null then
    raise exception 'Podaj poprawną datę urodzenia.' using errcode = '22023';
  end if;

  if submitted_birth_date > (current_date - interval '18 years')::date then
    raise exception 'Tren!uj jest dostępne wyłącznie dla osób pełnoletnich.'
      using errcode = '22023';
  end if;

  new.raw_user_meta_data := coalesce(new.raw_user_meta_data, '{}'::jsonb) - 'birth_date';
  return new;
end;
$$;

revoke all on function public.enforce_adult_signup() from public, anon, authenticated;

drop trigger if exists enforce_adult_signup_before_insert on auth.users;
create trigger enforce_adult_signup_before_insert
before insert on auth.users
for each row execute function public.enforce_adult_signup();
