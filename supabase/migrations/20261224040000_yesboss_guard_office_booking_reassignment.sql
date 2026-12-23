-- Guard office edits and driver reassignment with the same transaction lock as bulk dispatch.
-- This prevents manual edits from bypassing driver/vehicle compliance and schedule checks.

create or replace function public.yesboss_update_booking_office(
  p_booking_id uuid,
  p_booking jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_booking public.bookings%rowtype;
  v_driver uuid;
  v_vehicle uuid;
  v_vehicle_type text;
  v_guest_name text;
  v_guest_phone text;
  v_trip_type text;
  v_pickup text;
  v_dropoff text;
  v_flight text;
  v_date date;
  v_time time;
  v_driver_changed boolean;
  v_schedule_changed boolean;
begin
  if auth.uid() is null or not exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.is_active = true
      and lower(p.role) in ('admin', 'manager')
  ) then
    raise exception 'Active Admin or Manager access required';
  end if;

  if p_booking_id is null or p_booking is null or jsonb_typeof(p_booking) <> 'object' then
    raise exception 'A booking ID and booking object are required';
  end if;

  -- Use the same lock as bulk creation so manual edits cannot race bulk dispatch.
  -- Acquire it before the row lock to keep lock ordering consistent.
  perform pg_advisory_xact_lock(hashtext('yesboss_bulk_dispatch'));

  select *
    into v_booking
  from public.bookings
  where id = p_booking_id
  for update;

  if not found then
    raise exception 'Booking not found';
  end if;

  v_guest_name := nullif(trim(p_booking->>'guest_name'), '');
  v_guest_phone := nullif(trim(p_booking->>'guest_phone'), '');
  v_trip_type := lower(nullif(trim(p_booking->>'trip_type'), ''));
  v_pickup := nullif(trim(p_booking->>'pickup_location'), '');
  v_dropoff := nullif(trim(p_booking->>'dropoff_location'), '');
  v_flight := nullif(trim(p_booking->>'flight_number'), '');
  v_date := nullif(p_booking->>'booking_date', '')::date;
  v_time := nullif(p_booking->>'pickup_time', '')::time;
  v_driver := nullif(p_booking->>'assigned_driver', '')::uuid;

  if v_guest_name is null or v_pickup is null or v_dropoff is null or v_date is null or v_time is null then
    raise exception 'Guest, pickup, drop-off, date and pickup time are required';
  end if;
  if v_trip_type is null or v_trip_type not in ('arrival', 'departure') then
    raise exception 'Trip type must be Arrival or Departure';
  end if;

  v_driver_changed := v_driver is distinct from v_booking.assigned_driver;
  v_schedule_changed := v_date is distinct from v_booking.booking_date
    or v_time is distinct from v_booking.pickup_time;

  if v_driver_changed and v_booking.status in ('completed', 'cancelled') then
    raise exception 'Completed or cancelled bookings cannot be reassigned';
  end if;

  v_vehicle := v_booking.assigned_vehicle_id;
  v_vehicle_type := null;

  if v_driver is null then
    v_vehicle := null;
  elsif v_booking.status not in ('completed', 'cancelled')
      and (v_driver_changed or (v_schedule_changed and v_booking.status <> 'rejected')) then
    select veh.id, veh.vehicle_type
      into v_vehicle, v_vehicle_type
    from public.profiles p
    join lateral (
      select vv.id, vv.vehicle_type
      from public.vehicles vv
      where vv.status = 'active'
        and vv.registration_expiry is not null
        and vv.registration_expiry >= v_date
        and vv.insurance_expiry is not null
        and vv.insurance_expiry >= v_date
        and (vv.id = p.vehicle_id or vv.driver_id = p.id)
      order by (vv.id = p.vehicle_id) desc, vv.created_at asc
      limit 1
    ) veh on true
    where p.id = v_driver
      and lower(p.role) = 'driver'
      and p.is_active = true
      and not exists (
        select 1
        from public.driver_leave_requests l
        where l.driver_id = p.id
          and l.status = 'approved'
          and l.start_date <= v_date
          and l.end_date >= v_date
      )
      and not exists (
        select 1
        from public.driver_attendance a
        where a.driver_id = p.id
          and a.work_date = v_date
          and lower(coalesce(a.attendance_status, '')) in ('absent', 'off', 'leave')
      )
      and exists (
        select 1
        from public.driver_shifts s
        where s.driver_id = p.id
          and s.status in ('scheduled', 'confirmed')
          and s.shift_start <= ((v_date + v_time) at time zone 'Asia/Dubai')
          and s.shift_end >= ((v_date + v_time) at time zone 'Asia/Dubai')
      );

    if v_vehicle is null or v_vehicle_type is distinct from coalesce(v_booking.required_vehicle_type, 'Sedan') then
      raise exception 'Selected driver has no active matching vehicle with valid registration and insurance';
    end if;

    if exists (
      select 1
      from public.bookings b
      where b.id <> v_booking.id
        and b.assigned_driver = v_driver
        and b.status not in ('cancelled', 'completed', 'rejected')
        and abs(extract(epoch from ((b.booking_date + b.pickup_time) - (v_date + v_time)))) < 3600
    ) or exists (
      select 1
      from public.bookings b
      where b.id <> v_booking.id
        and b.assigned_vehicle_id = v_vehicle
        and b.status not in ('cancelled', 'completed', 'rejected')
        and abs(extract(epoch from ((b.booking_date + b.pickup_time) - (v_date + v_time)))) < 3600
    ) then
      raise exception 'Selected driver or vehicle has another booking within the 60-minute safety gap';
    end if;
  end if;

  update public.bookings
  set customer_name = v_guest_name,
      guest_name = v_guest_name,
      guest_phone = v_guest_phone,
      trip_type = v_trip_type,
      booking_type = v_trip_type,
      pickup_location = v_pickup,
      dropoff_location = v_dropoff,
      flight_number = v_flight,
      booking_date = v_date,
      pickup_time = v_time,
      assigned_driver = v_driver,
      assigned_vehicle_id = case
        when v_driver is null then null
        when v_driver_changed or v_schedule_changed then v_vehicle
        else v_booking.assigned_vehicle_id
      end,
      assigned_by = case
        when v_driver_changed and v_driver is not null then auth.uid()
        when v_driver_changed then null
        else v_booking.assigned_by
      end,
      status = case
        when v_driver_changed and v_driver is not null then 'assigned'
        when v_driver_changed then 'pending'
        else v_booking.status
      end
  where id = v_booking.id;

  return jsonb_build_object(
    'ok', true,
    'booking_id', v_booking.id,
    'assigned_driver', v_driver,
    'assigned_vehicle_id', case when v_driver is null then null else v_vehicle end,
    'status', case
      when v_driver_changed and v_driver is not null then 'assigned'
      when v_driver_changed then 'pending'
      else v_booking.status
    end
  );
end;
$function$;

revoke all on function public.yesboss_update_booking_office(uuid, jsonb) from public, anon;
grant execute on function public.yesboss_update_booking_office(uuid, jsonb) to authenticated;
