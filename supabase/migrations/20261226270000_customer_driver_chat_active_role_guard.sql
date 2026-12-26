create or replace function private.yesboss_my_customer_driver_chats_impl()
returns table(
  thread_id uuid,
  booking_id uuid,
  booking_reference text,
  booking_date date,
  pickup_location text,
  dropoff_location text,
  booking_status text,
  other_party_name text,
  other_party_role text,
  last_message_at timestamptz,
  last_message_preview text
)
language plpgsql
security definer
set search_path=''
as $ybimpl$
declare
  v_role text;
begin
  if auth.uid() is null then
    raise exception 'Sign in to access YESBOSS chat.';
  end if;

  select p.role into v_role
  from public.profiles p
  where p.id=auth.uid()
    and p.is_active is true
    and p.role in ('customer','driver');

  if v_role is null then
    raise exception 'An active Customer or Driver account is required to access YESBOSS chat.';
  end if;

  insert into public.customer_driver_chat_threads(booking_id,customer_user_id,driver_user_id)
  select distinct b.id,r.customer_user_id,b.assigned_driver
  from public.bookings b
  join public.customer_booking_requests r on r.linked_booking_id=b.id
  join public.profiles cp on cp.id=r.customer_user_id and cp.role='customer' and cp.is_active is true
  join public.profiles dp on dp.id=b.assigned_driver and dp.role='driver' and dp.is_active is true
  where b.assigned_driver is not null
    and lower(coalesce(b.status,'')) not in ('cancelled','canceled','rejected')
    and (
      (v_role='customer' and r.customer_user_id=auth.uid())
      or (v_role='driver' and b.assigned_driver=auth.uid())
    )
  on conflict(booking_id) do update
    set customer_user_id=excluded.customer_user_id,
        driver_user_id=excluded.driver_user_id,
        updated_at=now();

  return query
  select t.id,b.id,b.booking_reference,b.booking_date,b.pickup_location,b.dropoff_location,b.status,
    coalesce(other_profile.full_name,'YESBOSS User'),
    case when t.customer_user_id=auth.uid() then 'driver' else 'customer' end,
    latest.created_at,latest.body
  from public.customer_driver_chat_threads t
  join public.bookings b on b.id=t.booking_id
  join public.profiles other_profile
    on other_profile.id=case when t.customer_user_id=auth.uid() then t.driver_user_id else t.customer_user_id end
  left join lateral (
    select m.created_at,left(m.body,120) as body
    from public.customer_driver_chat_messages m
    where m.thread_id=t.id
    order by m.created_at desc
    limit 1
  ) latest on true
  where (
    (v_role='customer' and t.customer_user_id=auth.uid())
    or (v_role='driver' and t.driver_user_id=auth.uid() and b.assigned_driver=auth.uid())
  )
  order by coalesce(latest.created_at,t.updated_at) desc;
end;
$ybimpl$;

revoke all on function private.yesboss_my_customer_driver_chats_impl() from public,anon;
grant execute on function private.yesboss_my_customer_driver_chats_impl() to authenticated;