-- Tighten privileges for browser-authenticated roles.
-- RLS still controls row access for normal application CRUD.
-- These privileges bypass RLS or should only be used by trusted server code.
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;

-- Payment entitlements, payment records and administrator membership must
-- only be mutated by trusted server-side code, never directly by signed-in clients.
revoke insert, update, delete on table public.access_periods from authenticated;
revoke insert, update, delete on table public.admins from authenticated;
revoke insert, update, delete on table public.purchases from authenticated;

-- Prevent future tables created by the postgres owner from inheriting
-- dangerous table-level privileges for browser roles.
alter default privileges for role postgres in schema public
  revoke truncate, trigger, references on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
