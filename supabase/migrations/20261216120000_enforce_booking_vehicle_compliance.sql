-- Enforce driver/vehicle consistency and document validity for every booking creation
-- or dispatch-relevant edit, including requests that bypass the browser UI.
create or replace function public.yesboss_validate_booking_vehicle_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  assigned_vehicle public.vehicles%rowtype;
begin
  -- Existing legacy rows may have incomplete links. Do not block unrelated edits
  -- unless a dispatch-relevant field actually changes.
  if tg_op = 'UPDATE'
     and old.assigned_driver is not distinct from new.assigned_driver
     and old.assigned_vehicle_id is not distinct from new.assigned_vehicle_id
     and old.booking_date is not distinct from new.booking_date
     and old.required_vehicle_type is not distinct from new.required_vehicle_type then
    return new;
  end if;

  if new.assigned_driver is null and new.assigned_vehicle_id is null then
    return new;
  end if;

  if new.assigned_driver is null or new.assigned_vehicle_id is null then
    raise exception 'A booking must have both an assigned driver and an assigned vehicle, or neither.';
  end if;

  select * into assigned_vehicle
  from public.vehicles
  where id = new.assigned_vehicle_id
  for key share;

  if not found then
    raise exception 'Assigned vehicle does not exist.';
  end if;

  if assigned_vehicle.driver_id is distinct from new.assigned_driver then
    raise exception 'Assigned vehicle does not belong to the selected driver.';
  end if;

  if assigned_vehicle.status is distinct from 'active' then
    raise exception 'Only active vehicles can be assigned to a booking.';
  end if;

  if assigned_vehicle.vehicle_type is distinct from new.required_vehicle_type then
    raise exception 'Assigned vehicle class does not match the booking requirement.';
  end if;

  if assigned_vehicle.registration_expiry is null
     or assigned_vehicle.registration_expiry < new.booking_date then
    raise exception 'Vehicle registration must be valid on the booking pickup date.';
  end if;

  if assigned_vehicle.insurance_expiry is null
     or assigned_vehicle.insurance_expiry < new.booking_date then
    raise exception 'Vehicle insurance must be valid on the booking pickup date.';
  end if;

  return new;
end;
$$;

revoke all on function public.yesboss_validate_booking_vehicle_assignment() from public, anon, authenticated;

drop trigger if exists yesboss_booking_vehicle_assignment_insert on public.bookings;
create trigger yesboss_booking_vehicle_assignment_insert
before insert on public.bookings
for each row execute function public.yesboss_validate_booking_vehicle_assignment();

drop trigger if exists yesboss_booking_vehicle_assignment_update on public.bookings;
create trigger yesboss_booking_vehicle_assignment_update
before update of assigned_driver, assigned_vehicle_id, booking_date, required_vehicle_type on public.bookings
for each row execute function public.yesboss_validate_booking_vehicle_assignment();
