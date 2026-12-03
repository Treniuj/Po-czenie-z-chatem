-- Revoke unneeded direct profile deletion and write privileges on the aggregate view.

-- Profiles are created by the SECURITY DEFINER signup trigger and must not
-- be deleted directly through the public Data API.
REVOKE DELETE ON TABLE public.profiles FROM authenticated;

-- The aggregate view is read-only and must preserve underlying RLS checks.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.exercise_averages FROM authenticated;
GRANT SELECT ON TABLE public.exercise_averages TO authenticated;
