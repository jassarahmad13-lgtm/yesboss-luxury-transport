-- Validate GPS accuracy and stamp location samples with server time.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.driver_live_locations'::regclass
      and conname = 'driver_live_locations_accuracy_range_check'
  ) then
    alter table public.driver_live_locations
      add constraint driver_live_locations_accuracy_range_check
      check (accuracy_m is null or (accuracy_m >= 0 and accuracy_m <= 50000));
  end if;
end
$$;

create or replace function public.yesboss_stamp_driver_live_location()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  new.recorded_at := now();
  return new;
end;
$$;

revoke all on function public.yesboss_stamp_driver_live_location() from public, anon, authenticated;

drop trigger if exists yesboss_stamp_driver_live_location on public.driver_live_locations;
create trigger yesboss_stamp_driver_live_location
before insert or update on public.driver_live_locations
for each row execute function public.yesboss_stamp_driver_live_location();
