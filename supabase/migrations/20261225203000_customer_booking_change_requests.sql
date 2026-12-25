-- Customer cancellation and reschedule requests with office-only execution.
create table if not exists public.customer_booking_change_requests (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  customer_user_id uuid not null references public.profiles(id) on delete cascade,
  request_type text not null check (request_type in ('cancellation','reschedule')),
  requested_booking_date date,
  requested_pickup_time time,
  reason text not null check (length(trim(reason)) between 3 and 1000),
  status text not null default 'pending' check (status in ('pending','approved','declined')),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz not null default now(),
  constraint customer_booking_change_reschedule_fields check (
    (request_type = 'cancellation' and requested_booking_date is null and requested_pickup_time is null)
    or (request_type = 'reschedule' and requested_booking_date is not null and requested_pickup_time is not null)
  )
);
create index if not exists customer_booking_change_requests_customer_idx on public.customer_booking_change_requests(customer_user_id, created_at desc);
create index if not exists customer_booking_change_requests_office_idx on public.customer_booking_change_requests(status, created_at asc);
create unique index if not exists customer_booking_change_requests_one_pending_per_booking on public.customer_booking_change_requests(booking_id) where status = 'pending';
alter table public.customer_booking_change_requests enable row level security;
revoke all on table public.customer_booking_change_requests from public, anon, authenticated;
grant select, insert on table public.customer_booking_change_requests to authenticated;
drop policy if exists customer_booking_change_requests_read_own_or_staff on public.customer_booking_change_requests;
create policy customer_booking_change_requests_read_own_or_staff on public.customer_booking_change_requests for select to authenticated
using (customer_user_id = (select auth.uid()) or public.is_staff());
drop policy if exists customer_booking_change_requests_insert_own on public.customer_booking_change_requests;
create policy customer_booking_change_requests_insert_own on public.customer_booking_change_requests for insert to authenticated
with check (
 customer_user_id = (select auth.uid()) and status = 'pending' and reviewed_by is null and reviewed_at is null
 and exists (
  select 1 from public.profiles p
  join public.customer_booking_requests r on r.customer_user_id = p.id
  join public.bookings b on b.id = r.linked_booking_id
  where p.id = (select auth.uid()) and p.role = 'customer' and p.is_active = true
   and r.customer_user_id = (select auth.uid()) and r.linked_booking_id = booking_id
   and b.status in ('pending','assigned') and b.booking_date >= (now() at time zone 'Asia/Dubai')::date
 )
);
create or replace function public.yesboss_review_customer_booking_change_request(p_request_id uuid,p_decision text,p_review_notes text default null)
returns table (request_id uuid,status text,booking_id uuid,booking_status text)
language plpgsql security definer set search_path = ''
as $$
declare
 v_request public.customer_booking_change_requests%rowtype;
 v_booking public.bookings%rowtype;
 v_status text;
begin
 if auth.uid() is null or not public.is_staff() then raise exception 'Only active YESBOSS office staff can review change requests.'; end if;
 if p_decision not in ('approved','declined') then raise exception 'Decision must be approved or declined.'; end if;
 if p_review_notes is not null and length(trim(p_review_notes)) > 1000 then raise exception 'Review notes must be 1000 characters or fewer.'; end if;
 select * into v_request from public.customer_booking_change_requests where id = p_request_id for update;
 if not found then raise exception 'Change request not found.'; end if;
 if v_request.status <> 'pending' then
  if v_request.status = p_decision then
   select * into v_booking from public.bookings where id = v_request.booking_id;
   return query select v_request.id,v_request.status,v_request.booking_id,v_booking.status; return;
  end if;
  raise exception 'This change request has already been reviewed.';
 end if;
 select * into v_booking from public.bookings where id = v_request.booking_id for update;
 if not found then raise exception 'Operational booking not found.'; end if;
 if p_decision = 'approved' then
  if v_booking.status not in ('pending','assigned') or v_booking.booking_date < (now() at time zone 'Asia/Dubai')::date then
   raise exception 'This trip has progressed or its date has passed. Handle it directly in the operational booking workspace.';
  end if;
  if v_request.request_type = 'cancellation' then
   update public.bookings set status = 'cancelled' where id = v_booking.id;
  else
   if v_request.requested_booking_date < (now() at time zone 'Asia/Dubai')::date
    or (v_request.requested_booking_date = (now() at time zone 'Asia/Dubai')::date and v_request.requested_pickup_time <= (now() at time zone 'Asia/Dubai')::time) then
    raise exception 'The requested new pickup time must be in the future in Dubai.';
   end if;
   update public.bookings set booking_date = v_request.requested_booking_date,pickup_time = v_request.requested_pickup_time where id = v_booking.id;
  end if;
 end if;
 update public.customer_booking_change_requests set status = p_decision,reviewed_by = auth.uid(),reviewed_at = now(),
  review_notes = nullif(trim(coalesce(p_review_notes,'')), '') where id = v_request.id;
 select b.status into v_status from public.bookings b where b.id = v_booking.id;
 return query select v_request.id,p_decision,v_booking.id,v_status;
end;
$$;
revoke all on function public.yesboss_review_customer_booking_change_request(uuid,text,text) from public, anon;
grant execute on function public.yesboss_review_customer_booking_change_request(uuid,text,text) to authenticated;
