-- Customer corporate-account applications with staff-only review.
create table if not exists public.customer_corporate_account_requests (
  id uuid primary key default gen_random_uuid(),
  customer_user_id uuid not null references public.profiles(id) on delete cascade,
  company_name text not null check (length(trim(company_name)) between 2 and 160),
  contact_person text not null check (length(trim(contact_person)) between 2 and 120),
  business_email text not null check (length(trim(business_email)) between 5 and 254),
  business_phone text not null check (length(trim(business_phone)) between 5 and 40),
  trade_license_number text check (trade_license_number is null or length(trim(trade_license_number)) between 3 and 80),
  estimated_monthly_rides integer not null default 10 check (estimated_monthly_rides between 1 and 5000),
  billing_address text check (billing_address is null or length(trim(billing_address)) <= 500),
  additional_notes text not null default '' check (length(additional_notes) <= 1500),
  status text not null default 'pending' check (status in ('pending','under_review','approved','declined')),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  review_notes text check (review_notes is null or length(review_notes) <= 1500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists customer_corporate_requests_owner_idx
 on public.customer_corporate_account_requests(customer_user_id,created_at desc);
create index if not exists customer_corporate_requests_status_idx
 on public.customer_corporate_account_requests(status,created_at desc);
alter table public.customer_corporate_account_requests enable row level security;
drop policy if exists customer_corporate_requests_insert_own on public.customer_corporate_account_requests;
create policy customer_corporate_requests_insert_own on public.customer_corporate_account_requests
for insert to authenticated with check (
 customer_user_id=(select auth.uid()) and status='pending' and reviewed_by is null and reviewed_at is null
 and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='customer' and p.is_active=true)
);
drop policy if exists customer_corporate_requests_read_own_or_staff on public.customer_corporate_account_requests;
create policy customer_corporate_requests_read_own_or_staff on public.customer_corporate_account_requests
for select to authenticated using (
 customer_user_id=(select auth.uid()) or public.is_staff()
);
drop policy if exists customer_corporate_requests_staff_update on public.customer_corporate_account_requests;
create policy customer_corporate_requests_staff_update on public.customer_corporate_account_requests
for update to authenticated using (public.is_staff()) with check (public.is_staff());
revoke all on public.customer_corporate_account_requests from public, anon;
grant select,insert,update on public.customer_corporate_account_requests to authenticated;
