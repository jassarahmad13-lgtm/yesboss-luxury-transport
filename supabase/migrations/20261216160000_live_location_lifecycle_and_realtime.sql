-- Stop a driver's live location feed when the trip ends or the booking is reassigned.
create or replace function public.yesboss_stop_live_location_after_booking_change()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if (
       old.status is distinct from new.status
       and new.status in ('completed','cancelled','rejected')
     )
     or old.assigned_driver is distinct from new.assigned_driver then
    update public.driver_live_locations
    set sharing_active = false,
        recorded_at = now()
    where booking_id = new.id
      and sharing_active = true;
  end if;
  return new;
end;
$$;

revoke all on function public.yesboss_stop_live_location_after_booking_change() from public, anon, authenticated;

drop trigger if exists yesboss_stop_live_location_after_booking_change on public.bookings;
create trigger yesboss_stop_live_location_after_booking_change
after update of status, assigned_driver on public.bookings
for each row execute function public.yesboss_stop_live_location_after_booking_change();

create index if not exists driver_live_locations_active_recorded_at_idx
on public.driver_live_locations (recorded_at desc)
where sharing_active = true;

create index if not exists driver_live_locations_booking_id_idx
on public.driver_live_locations (booking_id);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'driver_live_locations'
  ) then
    execute 'alter publication supabase_realtime add table public.driver_live_locations';
  end if;
end
$$;
