-- Customer promo codes and audited applications. Customers can request a code;
-- only active admin/manager staff can approve its use.
create table if not exists public.customer_promo_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code) and code ~ '^[A-Z0-9][A-Z0-9_-]{2,31}$'),
  description text not null default '',
  discount_type text not null check (discount_type in ('percentage','fixed')),
  discount_value numeric(12,2) not null check (discount_value > 0),
  max_discount_amount numeric(12,2),
  minimum_subtotal numeric(12,2) not null default 0 check (minimum_subtotal >= 0),
  currency text not null default 'AED' check (currency = 'AED'),
  usage_limit integer check (usage_limit is null or usage_limit > 0),
  per_customer_limit integer not null default 1 check (per_customer_limit > 0),
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  active boolean not null default true,
  created_by uuid references public.profiles(id),
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (discount_type <> 'percentage' or discount_value <= 100),
  check (max_discount_amount is null or max_discount_amount > 0),
  check (expires_at is null or expires_at > starts_at)
);

create table if not exists public.customer_promo_applications (
  id uuid primary key default gen_random_uuid(),
  promo_code_id uuid not null references public.customer_promo_codes(id),
  request_id uuid not null unique references public.customer_booking_requests(id) on delete cascade,
  customer_user_id uuid not null references public.profiles(id) on delete cascade,
  code_snapshot text not null,
  discount_type text not null check (discount_type in ('percentage','fixed')),
  discount_value numeric(12,2) not null check (discount_value > 0),
  status text not null default 'pending' check (status in ('pending','approved','declined')),
  review_notes text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists customer_promo_applications_code_status_idx
  on public.customer_promo_applications(promo_code_id,status,created_at);
create index if not exists customer_promo_applications_customer_idx
  on public.customer_promo_applications(customer_user_id,created_at desc);

alter table public.customer_promo_codes enable row level security;
alter table public.customer_promo_applications enable row level security;

revoke all on public.customer_promo_codes from public, anon, authenticated;
grant select, insert, update, delete on public.customer_promo_codes to authenticated;
drop policy if exists customer_promo_codes_staff_select on public.customer_promo_codes;
create policy customer_promo_codes_staff_select on public.customer_promo_codes for select to authenticated using (public.is_staff());
drop policy if exists customer_promo_codes_staff_insert on public.customer_promo_codes;
create policy customer_promo_codes_staff_insert on public.customer_promo_codes for insert to authenticated with check (public.is_staff() and created_by = (select auth.uid()));
drop policy if exists customer_promo_codes_staff_update on public.customer_promo_codes;
create policy customer_promo_codes_staff_update on public.customer_promo_codes for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists customer_promo_codes_staff_delete on public.customer_promo_codes;
create policy customer_promo_codes_staff_delete on public.customer_promo_codes for delete to authenticated using (public.is_staff());

revoke all on public.customer_promo_applications from public, anon, authenticated;
grant select on public.customer_promo_applications to authenticated;
drop policy if exists customer_promo_applications_customer_or_staff_select on public.customer_promo_applications;
create policy customer_promo_applications_customer_or_staff_select on public.customer_promo_applications for select to authenticated using (customer_user_id = (select auth.uid()) or public.is_staff());

create or replace function public.yesboss_validate_customer_promo_code(p_code text)
returns table (
  code text, description text, discount_type text, discount_value numeric,
  max_discount_amount numeric, minimum_subtotal numeric, currency text, expires_at timestamptz
)
language plpgsql
security definer
set search_path = ''
stable
as $$
declare v_user_id uuid := (select auth.uid()); v_code public.customer_promo_codes%rowtype;
begin
  if v_user_id is null or not exists (
    select 1 from public.profiles p where p.id=v_user_id and p.role='customer' and p.is_active=true
  ) then raise exception 'An active customer account is required.'; end if;
  select * into v_code from public.customer_promo_codes c
    where c.code=upper(trim(coalesce(p_code,''))) and c.active=true
      and c.starts_at <= now() and (c.expires_at is null or c.expires_at > now());
  if not found then raise exception 'This promo code is invalid, inactive or expired.'; end if;
  if v_code.usage_limit is not null and (
    select count(*) from public.customer_promo_applications a
    where a.promo_code_id=v_code.id and a.status in ('pending','approved')
  ) >= v_code.usage_limit then raise exception 'This promo code has reached its usage limit.'; end if;
  if (
    select count(*) from public.customer_promo_applications a
    where a.promo_code_id=v_code.id and a.customer_user_id=v_user_id and a.status in ('pending','approved')
  ) >= v_code.per_customer_limit then raise exception 'You have already used this promo code the maximum number of times.'; end if;
  return query select v_code.code,v_code.description,v_code.discount_type,v_code.discount_value,
    v_code.max_discount_amount,v_code.minimum_subtotal,v_code.currency,v_code.expires_at;
end;
$$;

create or replace function public.yesboss_apply_customer_promo_code(p_request_id uuid,p_code text)
returns table (application_id uuid, code text, discount_type text, discount_value numeric, status text)
language plpgsql
security definer
set search_path = ''
as $$
declare v_user_id uuid := (select auth.uid()); v_code public.customer_promo_codes%rowtype; v_request public.customer_booking_requests%rowtype; v_application_id uuid;
begin
  if v_user_id is null or not exists (
    select 1 from public.profiles p where p.id=v_user_id and p.role='customer' and p.is_active=true
  ) then raise exception 'An active customer account is required.'; end if;
  select * into v_request from public.customer_booking_requests r
    where r.id=p_request_id and r.customer_user_id=v_user_id for update;
  if not found or v_request.status <> 'pending' then raise exception 'Only your pending ride request can receive a promo code.'; end if;
  select * into v_code from public.customer_promo_codes c
    where c.code=upper(trim(coalesce(p_code,''))) and c.active=true
      and c.starts_at <= now() and (c.expires_at is null or c.expires_at > now())
    for update;
  if not found then raise exception 'This promo code is invalid, inactive or expired.'; end if;
  if exists (select 1 from public.customer_promo_applications a where a.request_id=p_request_id) then
    raise exception 'A promo code has already been submitted for this ride request.';
  end if;
  if v_code.usage_limit is not null and (
    select count(*) from public.customer_promo_applications a
    where a.promo_code_id=v_code.id and a.status in ('pending','approved')
  ) >= v_code.usage_limit then raise exception 'This promo code has reached its usage limit.'; end if;
  if (
    select count(*) from public.customer_promo_applications a
    where a.promo_code_id=v_code.id and a.customer_user_id=v_user_id and a.status in ('pending','approved')
  ) >= v_code.per_customer_limit then raise exception 'You have already used this promo code the maximum number of times.'; end if;
  insert into public.customer_promo_applications(promo_code_id,request_id,customer_user_id,code_snapshot,discount_type,discount_value)
  values(v_code.id,p_request_id,v_user_id,v_code.code,v_code.discount_type,v_code.discount_value)
  returning id into v_application_id;
  return query select v_application_id,v_code.code,v_code.discount_type,v_code.discount_value,'pending'::text;
end;
$$;

create or replace function public.yesboss_review_customer_promo_application(
  p_application_id uuid,p_status text,p_review_notes text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_staff() then raise exception 'Only active YESBOSS admin or manager staff can review promo applications.'; end if;
  if p_status not in ('approved','declined') then raise exception 'Choose approved or declined.'; end if;
  update public.customer_promo_applications
  set status=p_status,review_notes=nullif(left(trim(coalesce(p_review_notes,'')),1000), ''),
      reviewed_by=(select auth.uid()),reviewed_at=now()
  where id=p_application_id and status='pending';
  if not found then raise exception 'Promo application is no longer pending.'; end if;
  return true;
end;
$$;

create or replace function public.yesboss_office_customer_promo_applications()
returns table (
  application_id uuid,request_id uuid,customer_user_id uuid,customer_name text,customer_phone text,
  booking_date date,pickup_location text,dropoff_location text,code text,discount_type text,
  discount_value numeric,status text,review_notes text,created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
stable
as $$
begin
  if auth.uid() is null or not public.is_staff() then raise exception 'Only active YESBOSS admin or manager staff can view promo applications.'; end if;
  return query
  select a.id,a.request_id,a.customer_user_id,r.customer_name,r.customer_phone,r.booking_date,
    r.pickup_location,r.dropoff_location,a.code_snapshot,a.discount_type,a.discount_value,
    a.status,a.review_notes,a.created_at
  from public.customer_promo_applications a
  join public.customer_booking_requests r on r.id=a.request_id
  order by a.created_at desc limit 500;
end;
$$;

revoke all on function public.yesboss_validate_customer_promo_code(text) from public,anon;
grant execute on function public.yesboss_validate_customer_promo_code(text) to authenticated;
revoke all on function public.yesboss_apply_customer_promo_code(uuid,text) from public,anon;
grant execute on function public.yesboss_apply_customer_promo_code(uuid,text) to authenticated;
revoke all on function public.yesboss_review_customer_promo_application(uuid,text,text) from public,anon;
grant execute on function public.yesboss_review_customer_promo_application(uuid,text,text) to authenticated;
revoke all on function public.yesboss_office_customer_promo_applications() from public,anon;
grant execute on function public.yesboss_office_customer_promo_applications() to authenticated;
