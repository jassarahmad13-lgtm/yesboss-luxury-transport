-- Prevent punctuation-only or otherwise digit-empty phone values from matching a CRM customer.
-- Only a plausible normalized phone number can be used for automatic customer linking.
create or replace function public.yesboss_convert_customer_request_to_booking(p_request_id uuid)
returns table (booking_id uuid, booking_reference text)
language plpgsql
security invoker
set search_path = public
as $$
declare
  req public.customer_booking_requests%rowtype;
  new_id uuid;
  new_reference text;
  customer_match_count integer := 0;
  matched_customer_id uuid;
  normalized_request_phone text;
begin
  if auth.uid() is null or not public.is_staff() then
    raise exception 'Only active YESBOSS office staff can convert customer requests.';
  end if;

  select * into req
  from public.customer_booking_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Customer request not found.';
  end if;

  if req.linked_booking_id is not null then
    return query
      select b.id, b.booking_reference
      from public.bookings b
      where b.id = req.linked_booking_id;
    return;
  end if;

  if req.status in ('declined', 'cancelled') then
    raise exception 'Declined or cancelled requests cannot become bookings.';
  end if;

  normalized_request_phone := regexp_replace(coalesce(req.customer_phone, ''), '[^0-9]', '', 'g');
  if length(normalized_request_phone) between 5 and 30 then
    select count(*), (array_agg(c.id order by c.created_at))[1]
      into customer_match_count, matched_customer_id
    from public.customers c
    where c.status = 'active'
      and regexp_replace(coalesce(c.phone, ''), '[^0-9]', '', 'g') = normalized_request_phone;
  end if;

  if customer_match_count <> 1 then
    matched_customer_id := null;
  end if;

  new_reference := 'YESBOSS-' || to_char(req.booking_date, 'YYYYMMDD') || '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.bookings (
    booking_reference, customer_id, customer_name, guest_name, guest_phone,
    trip_type, booking_type, pickup_location, dropoff_location,
    booking_date, pickup_time, required_vehicle_type, passenger_count,
    special_instructions, status, created_by, assigned_by
  ) values (
    new_reference, matched_customer_id, req.customer_name, req.customer_name, req.customer_phone,
    'point_to_point', 'point_to_point', req.pickup_location, req.dropoff_location,
    req.booking_date, req.pickup_time, req.vehicle_type, req.passenger_count,
    req.notes, 'pending', auth.uid(), null
  )
  returning id into new_id;

  update public.customer_booking_requests
  set status = 'confirmed',
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      linked_booking_id = new_id
  where id = req.id;

  return query select new_id, new_reference;
end;
$$;

revoke all on function public.yesboss_convert_customer_request_to_booking(uuid) from public, anon;
grant execute on function public.yesboss_convert_customer_request_to_booking(uuid) to authenticated;
