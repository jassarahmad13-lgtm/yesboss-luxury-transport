-- YESBOSS release preflight (READ-ONLY)
-- Run in Supabase Dashboard > SQL Editor.
-- This script only reads catalog/schema metadata. It does not create, alter, or delete data.

-- 1) Required application tables and whether Row Level Security is enabled.
with expected(table_name) as (
  values
    ('profiles'),
    ('bookings'),
    ('booking_events'),
    ('booking_photos'),
    ('vehicles'),
    ('driver_device_access'),
    ('expenses')
)
select
  e.table_name,
  (c.oid is not null) as table_exists,
  coalesce(c.relrowsecurity, false) as rls_enabled,
  coalesce(c.relforcerowsecurity, false) as rls_forced
from expected e
left join pg_class c
  on c.oid = to_regclass('public.' || e.table_name)
order by e.table_name;

-- 2) Actual columns and types. Share this output to compare app expectations safely.
select
  table_name,
  ordinal_position,
  column_name,
  data_type,
  udt_name,
  is_nullable,
  column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in (
    'profiles', 'bookings', 'booking_events', 'booking_photos',
    'vehicles', 'driver_device_access', 'expenses'
  )
order by table_name, ordinal_position;

-- 3) Existing RLS policies on these tables.
select
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
from pg_policies
where schemaname = 'public'
  and tablename in (
    'profiles', 'bookings', 'booking_events', 'booking_photos',
    'vehicles', 'driver_device_access', 'expenses'
  )
order by tablename, policyname;

-- 4) Existing YESBOSS RPC functions and signatures.
select
  n.nspname as schema_name,
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as arguments,
  pg_get_function_result(p.oid) as return_type,
  p.prosecdef as security_definer
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname like 'yesboss_%'
order by p.proname, arguments;

-- 5) Storage bucket existence and privacy setting.
-- If permission is denied, run this section as the project owner in SQL Editor.
select id, name, public, created_at
from storage.buckets
where id = 'booking-photos' or name = 'booking-photos';

-- 6) Realtime publication status for bookings.
select
  exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) as realtime_publication_exists,
  exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'bookings'
  ) as bookings_in_realtime_publication;

-- IMPORTANT:
-- Do not paste service_role keys, passwords, access tokens, or private credentials.
-- Share only the result grids (schema/catalog information) needed for release review.
