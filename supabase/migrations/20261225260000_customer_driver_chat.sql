-- YESBOSS private customer-driver chat, restricted to assigned bookings.
create table if not exists public.customer_driver_chat_threads (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  customer_user_id uuid not null references public.profiles(id) on delete cascade,
  driver_user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customer_driver_chat_distinct_participants check (customer_user_id <> driver_user_id)
);
create index if not exists customer_driver_chat_threads_customer_idx
  on public.customer_driver_chat_threads(customer_user_id,updated_at desc);
create index if not exists customer_driver_chat_threads_driver_idx
  on public.customer_driver_chat_threads(driver_user_id,updated_at desc);

create table if not exists public.customer_driver_chat_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.customer_driver_chat_threads(id) on delete cascade,
  sender_user_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists customer_driver_chat_messages_thread_created_idx
  on public.customer_driver_chat_messages(thread_id,created_at desc);

alter table public.customer_driver_chat_threads enable row level security;
alter table public.customer_driver_chat_messages enable row level security;
revoke all on public.customer_driver_chat_threads,public.customer_driver_chat_messages from public,anon,authenticated;
grant select on public.customer_driver_chat_threads to authenticated;
grant select,insert on public.customer_driver_chat_messages to authenticated;

drop policy if exists customer_driver_chat_thread_select_participant on public.customer_driver_chat_threads;
create policy customer_driver_chat_thread_select_participant
  on public.customer_driver_chat_threads for select to authenticated
  using (
    customer_user_id=(select auth.uid())
    or (
      driver_user_id=(select auth.uid())
      and exists (
        select 1 from public.bookings b
        where b.id=booking_id and b.assigned_driver=(select auth.uid())
      )
    )
  );

drop policy if exists customer_driver_chat_message_select_participant on public.customer_driver_chat_messages;
create policy customer_driver_chat_message_select_participant
  on public.customer_driver_chat_messages for select to authenticated
  using (
    exists (
      select 1 from public.customer_driver_chat_threads t
      where t.id=thread_id
        and (
          t.customer_user_id=(select auth.uid())
          or (
            t.driver_user_id=(select auth.uid())
            and exists (
              select 1 from public.bookings b
              where b.id=t.booking_id and b.assigned_driver=(select auth.uid())
            )
          )
        )
    )
  );

drop policy if exists customer_driver_chat_message_insert_sender on public.customer_driver_chat_messages;
create policy customer_driver_chat_message_insert_sender
  on public.customer_driver_chat_messages for insert to authenticated
  with check (
    sender_user_id=(select auth.uid())
    and exists (
      select 1 from public.customer_driver_chat_threads t
      where t.id=thread_id
        and (
          t.customer_user_id=(select auth.uid())
          or (
            t.driver_user_id=(select auth.uid())
            and exists (
              select 1 from public.bookings b
              where b.id=t.booking_id and b.assigned_driver=(select auth.uid())
            )
          )
        )
    )
  );

create or replace function public.yesboss_my_customer_driver_chats()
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
as $ybchat$
begin
  if auth.uid() is null then
    raise exception 'Sign in to access YESBOSS chat.';
  end if;

  insert into public.customer_driver_chat_threads(booking_id,customer_user_id,driver_user_id)
  select distinct b.id,r.customer_user_id,b.assigned_driver
  from public.bookings b
  join public.customer_booking_requests r on r.linked_booking_id=b.id
  join public.profiles cp on cp.id=r.customer_user_id and cp.role='customer' and cp.is_active is true
  join public.profiles dp on dp.id=b.assigned_driver and dp.role='driver' and dp.is_active is true
  where b.assigned_driver is not null
    and lower(coalesce(b.status,'')) not in ('cancelled','canceled','rejected')
    and (r.customer_user_id=auth.uid() or b.assigned_driver=auth.uid())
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
  where t.customer_user_id=auth.uid()
     or (t.driver_user_id=auth.uid() and b.assigned_driver=auth.uid())
  order by coalesce(latest.created_at,t.updated_at) desc;
end;
$ybchat$;

revoke all on function public.yesboss_my_customer_driver_chats() from public,anon;
grant execute on function public.yesboss_my_customer_driver_chats() to authenticated;

do $ybdo$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime'
      and schemaname='public'
      and tablename='customer_driver_chat_messages'
  ) then
    alter publication supabase_realtime add table public.customer_driver_chat_messages;
  end if;
end;
$ybdo$;
