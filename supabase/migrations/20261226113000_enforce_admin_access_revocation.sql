-- Keep database authorization consistent with the frontend's administrator override semantics.
-- An admin_override row is also a persistent revocation marker when its ends_at is in the past.
CREATE OR REPLACE FUNCTION private.has_access()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.is_admin() OR CASE
    WHEN EXISTS (
      SELECT 1
      FROM public.access_periods
      WHERE user_id = (SELECT auth.uid())
        AND source = 'admin_override'
    ) THEN EXISTS (
      SELECT 1
      FROM public.access_periods
      WHERE user_id = (SELECT auth.uid())
        AND source = 'admin_override'
        AND now() >= starts_at
        AND now() < ends_at
    )
    ELSE EXISTS (
      SELECT 1
      FROM public.access_periods
      WHERE user_id = (SELECT auth.uid())
        AND source <> 'revoked'
        AND now() >= starts_at
        AND now() < ends_at
    )
  END;
$function$;

COMMENT ON FUNCTION private.has_access() IS
  'True for admins, active administrator overrides, or active purchase/manual periods when no revocation/override marker exists. An expired admin_override remains a revocation marker until a newer purchase or explicit admin grant removes it.';
