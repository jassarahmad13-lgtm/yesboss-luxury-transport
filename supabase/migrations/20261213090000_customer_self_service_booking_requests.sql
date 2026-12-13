alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role = any (array['admin','manager','driver','customer']::text[]));

alter table public.office_access_requests drop constraint if exists office_access_requests_requested_role_check;
alter table public.office_access_requests add constraint office_access_requests_requested_role_check check (requested_role = any (array['manager','driver','customer']::text[]));

create table if not exists public.customer_booking_requests (
  id uuid primary key default gen_random_uuid(),
  customer_user_id uuid not null references public.profiles(id) on delete cascade,
  customer_name text not null check (length(trim(customer_name)) between 2 and 100),
  customer_phone text not null check (length(trim(customer_phone)) between 5 and 30),
  pickup_location text not null check (length(trim(pickup_location)) between 2 and 300),
  dropoff_location text not null check (length(trim(dropoff_location)) between 2 and 300),
  booking_date date not null,
  pickup_time time not null,
  passenger_count integer not null default 1 check (passenger_count between 1 and 20),
  vehicle_type text not null default 'Sedan' check (vehicle_type in ('Sedan','SUV','Van')),
  notes text,
  status text not null default 'pending' check (status in ('pending','contacted','confirmed','declined','cancelled')),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  linked_booking_id uuid references public.bookings(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists customer_booking_requests_customer_date_idx
  on public.customer_booking_requests(customer_user_id, booking_date desc);
create index if not exists customer_booking_requests_status_date_idx
  on public.customer_booking_requests(status, booking_date);

alter table public.customer_booking_requests enable row level security;

drop policy if exists customer_requests_create_own on public.customer_booking_requests;
create policy customer_requests_create_own on public.customer_booking_requests
for insert to authenticated
with check (
  customer_user_id = (select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'customer' and p.is_active = true
  )
);

drop policy if exists customer_requests_read_own_or_staff on public.customer_booking_requests;
create policy customer_requests_read_own_or_staff on public.customer_booking_requests
for select to authenticated
using (
  customer_user_id = (select auth.uid())
  or public.is_staff()
);

drop policy if exists customer_requests_staff_update on public.customer_booking_requests;
create policy customer_requests_staff_update on public.customer_booking_requests
for update to authenticated
using (public.is_staff())
with check (public.is_staff());

comment on table public.customer_booking_requests is 'Customer self-service transport booking requests. Office staff review and convert confirmed requests into operational bookings.';
