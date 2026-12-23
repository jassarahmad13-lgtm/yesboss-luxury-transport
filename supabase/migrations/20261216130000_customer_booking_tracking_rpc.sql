-- Customer users can view safe progress details for bookings created from their own requests.
-- Do not add a broad bookings SELECT policy for customers.
create or replace function public.yesboss_get_my_customer_bookings()
returns table (
  booking_id uuid,
  booking_reference text,
  status text,
  booking_date date,
  pickup_time time,
  pickup_location text,
  dropoff_location text,
  required_vehicle_type text,
  passenger_count integer
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'customer' and p.is_active = true
  ) then
    raise exception 'An active customer account is required to view customer booking progress.';
  end if;

  return query
    select b.id, b.booking_reference, b.status, b.booking_date, b.pickup_time,
           b.pickup_location, b.dropoff_location, b.required_vehicle_type, b.passenger_count
    from public.customer_booking_requests r
    join public.bookings b on b.id = r.linked_booking_id
    where r.customer_user_id = auth.uid()
      and r.linked_booking_id is not null
    order by b.booking_date desc, b.pickup_time desc;
end;
$$;

revoke all on function public.yesboss_get_my_customer_bookings() from public, anon;
grant execute on function public.yesboss_get_my_customer_bookings() to authenticated;
