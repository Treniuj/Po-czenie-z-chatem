-- Każdy profil otrzymuje polską rangę treningową.
-- Pole jest celowo typu text bez zamkniętego CHECK, aby przyszłe rangi
-- można było dodać bez migracji danych i zmiany typu.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS training_level text NOT NULL DEFAULT 'Początkujący';

-- Uzupełnij ewentualne profile utworzone przed dodaniem wartości domyślnej.
UPDATE public.profiles
SET training_level = 'Początkujący'
WHERE training_level IS NULL OR btrim(training_level) = '';

ALTER TABLE public.profiles
  ALTER COLUMN training_level SET DEFAULT 'Początkujący',
  ALTER COLUMN training_level SET NOT NULL;

-- Ranga jest informacją systemową. Zwykły użytkownik może ją odczytać,
-- ale nie może samodzielnie zmieniać. service_role zachowuje uprawnienia.
REVOKE UPDATE (training_level) ON public.profiles FROM authenticated;

COMMENT ON COLUMN public.profiles.training_level IS
  'Polska nazwa rangi treningowej użytkownika; domyślnie Początkujący. Zmiany tylko po stronie administracyjnej.';
