-- Also honor legacy revocation rows created by older admin-management deployments.
-- Such rows may coexist with the original active Ecomfly period.
CREATE OR REPLACE FUNCTION private.has_access()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.is_admin() OR CASE
    WHEN EXISTS (
      SELECT 1 FROM public.access_periods
      WHERE user_id = (SELECT auth.uid()) AND source = 'admin_override'
    ) THEN EXISTS (
      SELECT 1 FROM public.access_periods
      WHERE user_id = (SELECT auth.uid())
        AND source = 'admin_override'
        AND now() >= starts_at AND now() < ends_at
    )
    WHEN EXISTS (
      SELECT 1 FROM public.access_periods
      WHERE user_id = (SELECT auth.uid()) AND source = 'revoked'
    ) THEN EXISTS (
      SELECT 1 FROM public.access_periods a
      WHERE a.user_id = (SELECT auth.uid())
        AND a.source NOT IN ('revoked', 'admin_override')
        AND a.starts_at > (
          SELECT max(r.ends_at) FROM public.access_periods r
          WHERE r.user_id = (SELECT auth.uid()) AND r.source = 'revoked'
        )
        AND now() >= a.starts_at AND now() < a.ends_at
    )
    ELSE EXISTS (
      SELECT 1 FROM public.access_periods
      WHERE user_id = (SELECT auth.uid())
        AND source NOT IN ('revoked', 'admin_override')
        AND now() >= starts_at AND now() < ends_at
    )
  END;
$function$;

COMMENT ON FUNCTION private.has_access() IS
  'Admins bypass paid access. Active admin_override periods take precedence; expired overrides remain revocation markers. Legacy revoked periods block all earlier access periods until a newer purchase or explicit admin grant begins after the latest revocation.';
