-- Fleet integrity: normalize plate uniqueness and keep a single vehicle per driver.
create unique index if not exists vehicles_plate_number_normalized_key
  on public.vehicles (upper(regexp_replace(btrim(plate_number), '[[:space:]]+', '', 'g')));
create unique index if not exists vehicles_driver_id_unique
  on public.vehicles (driver_id) where driver_id is not null;

create or replace function public.sync_vehicle_driver_profile_link()
returns trigger language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'DELETE' then
    update public.profiles set vehicle_id = null
      where id = old.driver_id and vehicle_id = old.id;
    return old;
  end if;
  if tg_op = 'UPDATE' and old.driver_id is distinct from new.driver_id then
    update public.profiles set vehicle_id = null
      where id = old.driver_id and vehicle_id = old.id;
  end if;
  if new.driver_id is not null then
    update public.profiles set vehicle_id = new.id where id = new.driver_id;
  end if;
  return new;
end;
$$;
revoke all on function public.sync_vehicle_driver_profile_link() from public, anon, authenticated;
drop trigger if exists vehicles_sync_driver_profile_link on public.vehicles;
create trigger vehicles_sync_driver_profile_link
after insert or update of driver_id on public.vehicles
for each row execute function public.sync_vehicle_driver_profile_link();

comment on index public.vehicles_plate_number_normalized_key
is 'Prevents duplicate vehicle plates regardless of whitespace or letter case.';
comment on index public.vehicles_driver_id_unique
is 'Ensures a driver has at most one linked fleet vehicle.';

create or replace function public.clear_vehicle_driver_profile_link_before_delete()
returns trigger language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  update public.profiles set vehicle_id = null
    where id = old.driver_id and vehicle_id = old.id;
  return old;
end;
$$;
revoke all on function public.clear_vehicle_driver_profile_link_before_delete() from public, anon, authenticated;
drop trigger if exists vehicles_clear_driver_profile_before_delete on public.vehicles;
create trigger vehicles_clear_driver_profile_before_delete
before delete on public.vehicles
for each row execute function public.clear_vehicle_driver_profile_link_before_delete();
