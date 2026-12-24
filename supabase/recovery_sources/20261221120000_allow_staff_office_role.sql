-- YESBOSS: align database role constraints with the supported Office Staff login.
-- The application accepts staff as an Office role, but earlier constraints omitted it.
-- Keep staff separate from privileged admin/manager roles; permission checks remain role-specific.

alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role = any (array['admin','manager','staff','driver','customer']::text[]));

alter table public.office_access_requests
  drop constraint if exists office_access_requests_requested_role_check;

alter table public.office_access_requests
  add constraint office_access_requests_requested_role_check
  check (requested_role = any (array['manager','staff','driver','customer']::text[]));
