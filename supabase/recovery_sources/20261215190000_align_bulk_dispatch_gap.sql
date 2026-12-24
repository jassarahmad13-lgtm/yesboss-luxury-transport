create or replace function public.yesboss_bulk_create_bookings(p_bookings jsonb, p_auto_assign boolean default true)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_item jsonb; v_name text; v_phone text; v_trip text; v_pickup text; v_dropoff text;
  v_flight text; v_reference text; v_date date; v_time time; v_required_vehicle text;
  v_driver uuid; v_vehicle uuid; v_vehicle_type text; v_ref text; v_status text; v_existing_ref text;
  v_result jsonb := '[]'::jsonb; v_index integer := 0;
begin
  if auth.uid() is null or not public.is_staff() then raise exception 'Active office access required'; end if;
  if p_bookings is null or jsonb_typeof(p_bookings) <> 'array' then raise exception 'Bookings must be supplied as a JSON array'; end if;
  if jsonb_array_length(p_bookings) = 0 then raise exception 'Provide at least one booking'; end if;
  if jsonb_array_length(p_bookings) > 100 then raise exception 'Maximum 100 bookings per import'; end if;
  perform pg_advisory_xact_lock(hashtext('yesboss_bulk_dispatch'));

  for v_item in select value from jsonb_array_elements(p_bookings) loop
    v_index := v_index + 1;
    v_name := nullif(trim(v_item->>'guest_name'),'');
    v_phone := nullif(trim(v_item->>'guest_phone'),'');
    v_trip := lower(coalesce(nullif(trim(v_item->>'trip_type'),''),''));
    v_pickup := nullif(trim(v_item->>'pickup_location'),'');
    v_dropoff := nullif(trim(v_item->>'dropoff_location'),'');
    v_flight := nullif(trim(v_item->>'flight_number'),'');
    v_reference := nullif(trim(v_item->>'source_reference'),'');
    v_date := nullif(v_item->>'booking_date','')::date;
    v_time := nullif(v_item->>'pickup_time','')::time;
    v_required_vehicle := coalesce(nullif(trim(v_item->>'required_vehicle_type'),''),'Sedan');
    v_driver := nullif(v_item->>'assigned_driver','')::uuid;
    v_vehicle := null; v_vehicle_type := null;

    if v_name is null or v_pickup is null or v_dropoff is null or v_date is null or v_time is null then
      raise exception 'Booking row % is missing a required field', v_index;
    end if;
    if v_trip not in ('arrival','departure') then raise exception 'Booking row % must specify Arrival or Departure', v_index; end if;
    if v_required_vehicle not in ('Sedan','SUV','Van') then raise exception 'Booking row % has an invalid vehicle requirement', v_index; end if;

    -- A repeated WhatsApp forward must not create the same external booking twice.
    v_existing_ref := null;
    if v_reference is not null then
      select b.booking_reference into v_existing_ref
      from public.bookings b
      where lower(btrim(b.source_reference)) = lower(btrim(v_reference))
      limit 1;
    end if;

    -- Server-side fingerprint protection: the advisory lock above serializes
    -- concurrent imports, and this query also catches duplicates without an
    -- external WhatsApp/reference ID, including earlier rows in this batch.
    if v_existing_ref is null then
      select b.booking_reference into v_existing_ref
      from public.bookings b
      where b.booking_date = v_date
        and b.pickup_time = v_time
        and lower(regexp_replace(btrim(coalesce(b.guest_name,b.customer_name,'')), '\s+', ' ', 'g'))
            = lower(regexp_replace(btrim(v_name), '\s+', ' ', 'g'))
        and lower(regexp_replace(btrim(coalesce(b.pickup_location,'')), '\s+', ' ', 'g'))
            = lower(regexp_replace(btrim(v_pickup), '\s+', ' ', 'g'))
        and lower(regexp_replace(btrim(coalesce(b.dropoff_location,'')), '\s+', ' ', 'g'))
            = lower(regexp_replace(btrim(v_dropoff), '\s+', ' ', 'g'))
        and coalesce(b.status,'') <> 'cancelled'
      order by b.created_at asc
      limit 1;
    end if;
    if v_existing_ref is not null then
      v_result := v_result || jsonb_build_array(jsonb_build_object(
        'booking_reference',v_existing_ref,'source_reference',v_reference,
        'required_vehicle_type',v_required_vehicle,'status','duplicate',
        'duplicate_reason','Matching guest, date, time and route already exist'
      ));
      continue;
    end if;

    if v_driver is not null then
      select veh.id, veh.vehicle_type into v_vehicle, v_vehicle_type
      from public.profiles p
      join lateral (
        select vv.id, vv.vehicle_type from public.vehicles vv
        where vv.status='active' and vv.registration_expiry is not null and vv.registration_expiry >= v_date and vv.insurance_expiry is not null and vv.insurance_expiry >= v_date and (vv.id=p.vehicle_id or vv.driver_id=p.id)
        order by (vv.id=p.vehicle_id) desc, vv.created_at asc limit 1
      ) veh on true
      where p.id=v_driver and lower(p.role)='driver' and p.is_active=true
        and not exists (
          select 1 from public.driver_leave_requests l
          where l.driver_id=p.id and l.status='approved'
            and l.start_date <= v_date and l.end_date >= v_date
        )
        and not exists (
          select 1 from public.driver_attendance a
          where a.driver_id=p.id and a.work_date=v_date
            and lower(coalesce(a.attendance_status,'')) in ('absent','off','leave')
        )
        and exists (
          select 1 from public.driver_shifts s
          where s.driver_id=p.id and s.status in ('scheduled','confirmed')
            and s.shift_start <= ((v_date + v_time) at time zone 'Asia/Dubai')
            and s.shift_end >= ((v_date + v_time) at time zone 'Asia/Dubai')
        );

      if v_vehicle is null or v_vehicle_type is distinct from v_required_vehicle then
        raise exception 'Booking row %: selected driver has no active matching % vehicle', v_index, v_required_vehicle;
      end if;
      if exists (
        select 1 from public.bookings b where b.assigned_driver=v_driver
          and b.status not in ('cancelled','completed','rejected')
          and abs(extract(epoch from ((b.booking_date+b.pickup_time)-(v_date+v_time)))) < 3600
      ) or exists (
        select 1 from public.bookings b where b.assigned_vehicle_id=v_vehicle
          and b.status not in ('cancelled','completed','rejected')
          and abs(extract(epoch from ((b.booking_date+b.pickup_time)-(v_date+v_time)))) < 3600
      ) then raise exception 'Booking row % conflicts with the selected driver or vehicle schedule', v_index; end if;
    elsif p_auto_assign then
      select p.id, veh.id, veh.vehicle_type into v_driver, v_vehicle, v_vehicle_type
      from public.profiles p
      join lateral (
        select vv.id, vv.vehicle_type from public.vehicles vv
        where vv.status='active' and vv.registration_expiry is not null and vv.registration_expiry >= v_date and vv.insurance_expiry is not null and vv.insurance_expiry >= v_date and (vv.id=p.vehicle_id or vv.driver_id=p.id)
        order by (vv.id=p.vehicle_id) desc, vv.created_at asc limit 1
      ) veh on true
      where lower(p.role)='driver' and p.is_active=true and veh.vehicle_type=v_required_vehicle
        and not exists (
          select 1 from public.driver_leave_requests l
          where l.driver_id=p.id and l.status='approved'
            and l.start_date <= v_date and l.end_date >= v_date
        )
        and not exists (
          select 1 from public.driver_attendance a
          where a.driver_id=p.id and a.work_date=v_date
            and lower(coalesce(a.attendance_status,'')) in ('absent','off','leave')
        )
        and exists (
          select 1 from public.driver_shifts s
          where s.driver_id=p.id and s.status in ('scheduled','confirmed')
            and s.shift_start <= ((v_date + v_time) at time zone 'Asia/Dubai')
            and s.shift_end >= ((v_date + v_time) at time zone 'Asia/Dubai')
        )
        and not exists (
          select 1 from public.bookings b where b.assigned_driver=p.id
            and b.status not in ('cancelled','completed','rejected')
            and abs(extract(epoch from ((b.booking_date+b.pickup_time)-(v_date+v_time)))) < 3600
        )
        and not exists (
          select 1 from public.bookings b where b.assigned_vehicle_id=veh.id
            and b.status not in ('cancelled','completed','rejected')
            and abs(extract(epoch from ((b.booking_date+b.pickup_time)-(v_date+v_time)))) < 3600
        )
      order by
        (select count(*) from public.bookings b where b.assigned_driver=p.id and b.booking_date=v_date and b.status not in ('cancelled','completed','rejected')) asc,
        (select count(*) from public.bookings b where b.assigned_driver=p.id and b.booking_date between v_date-7 and v_date+7 and b.status not in ('cancelled','completed','rejected')) asc,
        p.full_name asc
      limit 1;
    end if;

    v_ref := 'YESBOSS-'||to_char(v_date,'YYYYMMDD')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,5));
    v_status := case when v_driver is null then 'pending' else 'assigned' end;
    insert into public.bookings (
      booking_reference,customer_name,guest_name,guest_phone,trip_type,booking_type,
      pickup_location,dropoff_location,flight_number,booking_date,pickup_time,
      assigned_driver,assigned_vehicle_id,required_vehicle_type,status,created_by,assigned_by,source_reference
    ) values (
      v_ref,v_name,v_name,v_phone,v_trip,v_trip,v_pickup,v_dropoff,v_flight,v_date,v_time,
      v_driver,v_vehicle,v_required_vehicle,v_status,auth.uid(),
      case when v_driver is null then null else auth.uid() end,v_reference
    );
    v_result := v_result || jsonb_build_array(jsonb_build_object(
      'booking_reference',v_ref,'assigned_driver',v_driver,'assigned_vehicle_id',v_vehicle,
      'required_vehicle_type',v_required_vehicle,'status',v_status,'source_reference',v_reference
    ));
  end loop;
  return v_result;
end;
$function$;

revoke all on function public.yesboss_bulk_create_bookings(jsonb,boolean) from public;
revoke all on function public.yesboss_bulk_create_bookings(jsonb,boolean) from anon;
grant execute on function public.yesboss_bulk_create_bookings(jsonb,boolean) to authenticated;
