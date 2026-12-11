-- YESBOSS database verification (read-only)
select
  to_regclass('public.expenses') is not null as expenses_table_exists,
  to_regclass('public.vehicles') is not null as vehicles_table_exists,
  exists (select 1 from information_schema.columns where table_schema='public' and table_name='vehicles' and column_name='vehicle_type') as vehicle_type_column_exists,
  exists (select 1 from information_schema.columns where table_schema='public' and table_name='vehicles' and column_name='color') as vehicle_color_column_exists,
  exists (select 1 from information_schema.columns where table_schema='public' and table_name='vehicles' and column_name='status') as vehicle_status_column_exists,
  to_regprocedure('public.yesboss_set_driver_active_status(uuid,boolean)') is not null as driver_status_function_exists;

select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  count(p.policyname) as policy_count
from pg_class c
join pg_namespace n on n.oid=c.relnamespace
left join pg_policies p on p.schemaname=n.nspname and p.tablename=c.relname
where n.nspname='public' and c.relname in ('expenses','vehicles','bookings')
group by c.relname,c.relrowsecurity
order by c.relname;

select
  exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public' and tablename='bookings'
  ) as bookings_realtime_enabled;
