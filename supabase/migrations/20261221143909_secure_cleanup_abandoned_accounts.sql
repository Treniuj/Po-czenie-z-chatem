DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM vault.secrets
    WHERE name = 'treniuj_cleanup_internal_token'
  ) THEN
    PERFORM vault.create_secret(
      gen_random_uuid()::text || gen_random_uuid()::text,
      'treniuj_cleanup_internal_token',
      'Private token used only by the scheduled Tren!uj abandoned-account cleanup job',
      null
    );
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.verify_cleanup_token(p_token text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  expected text;
BEGIN
  IF p_token IS NULL OR length(p_token) < 32 THEN
    RETURN false;
  END IF;

  SELECT decrypted_secret
    INTO expected
    FROM vault.decrypted_secrets
   WHERE name = 'treniuj_cleanup_internal_token'
   LIMIT 1;

  RETURN expected IS NOT NULL AND p_token = expected;
END;
$function$;

REVOKE ALL ON FUNCTION public.verify_cleanup_token(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_cleanup_token(text) TO service_role;
