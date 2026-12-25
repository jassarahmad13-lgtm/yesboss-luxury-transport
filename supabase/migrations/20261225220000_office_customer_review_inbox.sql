create or replace function public.yesboss_office_customer_reviews()
returns table (
  review_id uuid,
  customer_name text,
  booking_reference text,
  booking_date date,
  pickup_location text,
  dropoff_location text,
  rating smallint,
  review_text text,
  reviewed_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null or not exists (
    select 1 from public.profiles p
    where p.id = v_user_id
      and p.role in ('admin','manager','office')
      and p.is_active is true
  ) then
    raise exception 'Active YESBOSS office access required';
  end if;

  return query
  select r.id, coalesce(p.full_name, 'Customer'), b.booking_reference,
         b.booking_date, b.pickup_location, b.dropoff_location,
         r.rating, r.review_text, r.created_at
  from public.customer_booking_reviews r
  join public.bookings b on b.id = r.booking_id
  left join public.profiles p on p.id = r.customer_user_id
  order by r.created_at desc
  limit 500;
end;
$$;

revoke all on function public.yesboss_office_customer_reviews() from public, anon;
grant execute on function public.yesboss_office_customer_reviews() to authenticated;
