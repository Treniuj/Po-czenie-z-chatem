-- pg_net is used by the scheduled cleanup job, which runs as postgres.
-- Do not expose outbound HTTP request functions to application client roles.
REVOKE USAGE ON SCHEMA net FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA net FROM PUBLIC, anon, authenticated;

-- Preserve the existing scheduled cleanup job.
GRANT USAGE ON SCHEMA net TO postgres;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA net TO postgres;
