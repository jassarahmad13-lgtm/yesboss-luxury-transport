-- Remove non-application object privileges from existing public tables.
-- RLS does not protect against TRUNCATE, REFERENCES, or TRIGGER privileges.
revoke truncate, references, trigger on all tables in schema public
  from public, anon, authenticated;

-- Supabase may create public objects as either supabase_admin or postgres.
-- Future tables must receive explicit, reviewed grants rather than broad defaults.
alter default privileges for role supabase_admin in schema public
  revoke all on tables from public, anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on tables from public, anon, authenticated;

-- Future sequences are private unless a migration explicitly grants access.
alter default privileges for role supabase_admin in schema public
  revoke all on sequences from public, anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from public, anon, authenticated;

-- New RPCs/triggers must explicitly grant EXECUTE only to intended roles.
alter default privileges for role supabase_admin in schema public
  revoke execute on functions from public, anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;
