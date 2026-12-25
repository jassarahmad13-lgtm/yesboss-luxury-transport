create table if not exists public.customer_booking_reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  customer_user_id uuid not null references public.profiles(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  review_text text not null default '' check (char_length(review_text) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customer_booking_reviews_one_per_trip unique (booking_id)
);

alter table public.customer_booking_reviews enable row level security;
revoke all on public.customer_booking_reviews from anon, authenticated;
grant select on public.customer_booking_reviews to authenticated;
drop policy if exists customer_booking_reviews_read_own on public.customer_booking_reviews;
create policy customer_booking_reviews_read_own
on public.customer_booking_reviews for select to authenticated
using (customer_user_id = (select auth.uid()));

create or replace function public.yesboss_customer_reviewable_trips()
returns table (
  booking_id uuid,
  booking_reference text,
  booking_date date,
  pickup_location text,
  dropoff_location text,
  review_id uuid,
  rating smallint,
  review_text text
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
    where p.id = v_user_id and p.role = 'customer' and p.is_active is true
  ) then
    raise exception 'Customer account required';
  end if;

  return query
  select b.id, b.booking_reference, b.booking_date, b.pickup_location,
         b.dropoff_location, r.id, r.rating, r.review_text
  from public.bookings b
  join public.customer_booking_requests cbr
    on cbr.linked_booking_id = b.id and cbr.customer_user_id = v_user_id
  left join public.customer_booking_reviews r
    on r.booking_id = b.id and r.customer_user_id = v_user_id
  where b.status = 'completed'
  order by b.booking_date desc, b.completed_at desc nulls last
  limit 100;
end;
$$;

create or replace function public.yesboss_submit_customer_review(
  p_booking_id uuid,
  p_rating integer,
  p_review_text text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_review_id uuid;
  v_text text := coalesce(p_review_text, '');
begin
  if v_user_id is null or not exists (
    select 1 from public.profiles p
    where p.id = v_user_id and p.role = 'customer' and p.is_active is true
  ) then
    raise exception 'Customer account required';
  end if;
  if p_booking_id is null or p_rating not between 1 and 5 then
    raise exception 'Choose a rating from 1 to 5';
  end if;
  if char_length(v_text) > 1000 then
    raise exception 'Review must be 1000 characters or fewer';
  end if;
  if not exists (
    select 1
    from public.bookings b
    join public.customer_booking_requests cbr
      on cbr.linked_booking_id = b.id
    where b.id = p_booking_id
      and b.status = 'completed'
      and cbr.customer_user_id = v_user_id
  ) then
    raise exception 'Only your completed trips can be reviewed';
  end if;

  insert into public.customer_booking_reviews
    (booking_id, customer_user_id, rating, review_text)
  values (p_booking_id, v_user_id, p_rating::smallint, btrim(v_text))
  returning id into v_review_id;
  return v_review_id;
exception
  when unique_violation then
    raise exception 'You have already reviewed this trip';
end;
$$;

revoke all on function public.yesboss_customer_reviewable_trips() from public, anon;
revoke all on function public.yesboss_submit_customer_review(uuid, integer, text) from public, anon;
grant execute on function public.yesboss_customer_reviewable_trips() to authenticated;
grant execute on function public.yesboss_submit_customer_review(uuid, integer, text) to authenticated;
