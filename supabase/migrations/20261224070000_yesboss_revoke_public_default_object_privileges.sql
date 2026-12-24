-- Remove non-application object privileges from existing public tables.
-- RLS does not protect against TRUNCATE, REFERENCES, or TRIGGER privileges.
revoke truncate, references, trigger on all tables in schema public
  from public, anon, authenticated;

-- Production migrations run as postgres. Keep future objects private by default;
-- migrations must explicitly grant the minimal privileges required by the app.
alter default privileges for role postgres in schema public
  revoke all on tables from public, anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from public, anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;
