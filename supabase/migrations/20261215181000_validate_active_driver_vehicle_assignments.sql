create or replace function public.validate_vehicle_driver_assignment()
returns trigger language plpgsql
set search_path = pg_catalog, public
as $$
declare v_role text; v_active boolean;
begin
  if new.driver_id is not null
     and (tg_op = 'INSERT' or old.driver_id is distinct from new.driver_id) then
    select p.role, p.is_active into v_role, v_active
    from public.profiles p where p.id = new.driver_id;
    if v_role is distinct from 'driver' or v_active is distinct from true then
      raise exception 'Only an active driver profile can be assigned to a vehicle.'
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists vehicles_validate_driver_assignment on public.vehicles;
create trigger vehicles_validate_driver_assignment
before insert or update of driver_id on public.vehicles
for each row execute function public.validate_vehicle_driver_assignment();
