-- YESBOSS: enable Supabase Realtime for live booking notifications.
-- Safe to run repeatedly. Realtime notifications require this migration and
-- the bookings table to be available in the supabase_realtime publication.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'bookings'
     ) then
    alter publication supabase_realtime add table public.bookings;
  end if;
end $$;
