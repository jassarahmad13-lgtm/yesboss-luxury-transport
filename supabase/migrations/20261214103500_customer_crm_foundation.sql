-- YESBOSS customer relationship management foundation.
-- Office-only access; archived records are retained for auditability.

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) between 2 and 140),
  phone text not null check (length(trim(phone)) between 5 and 40),
  email text,
  company_name text,
  customer_type text not null default 'individual'
    check (customer_type in ('individual','corporate','travel_agent','hotel_partner')),
  preferred_language text not null default 'English',
  notes text,
  tags text[] not null default '{}'::text[],
  status text not null default 'active' check (status in ('active','archived')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists customers_name_search_idx
  on public.customers using gin (to_tsvector('simple', full_name));
create index if not exists customers_phone_normalized_idx
  on public.customers ((regexp_replace(phone, '[^0-9]', '', 'g')));
create index if not exists customers_status_created_idx
  on public.customers (status, created_at desc);

alter table public.bookings
  add column if not exists customer_id uuid references public.customers(id) on delete set null;
create index if not exists bookings_customer_date_idx
  on public.bookings (customer_id, booking_date desc)
  where customer_id is not null;

alter table public.customers enable row level security;

drop policy if exists customers_office_read on public.customers;
create policy customers_office_read
on public.customers for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = (select auth.uid())
    and p.is_active = true
    and p.role in ('admin','manager','staff')
));

drop policy if exists customers_office_insert on public.customers;
create policy customers_office_insert
on public.customers for insert to authenticated
with check (exists (
  select 1 from public.profiles p
  where p.id = (select auth.uid())
    and p.is_active = true
    and p.role in ('admin','manager','staff')
));

drop policy if exists customers_office_update on public.customers;
create policy customers_office_update
on public.customers for update to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = (select auth.uid())
    and p.is_active = true
    and p.role in ('admin','manager','staff')
))
with check (exists (
  select 1 from public.profiles p
  where p.id = (select auth.uid())
    and p.is_active = true
    and p.role in ('admin','manager','staff')
));

revoke all on public.customers from anon, authenticated;
grant select, insert, update on public.customers to authenticated;
