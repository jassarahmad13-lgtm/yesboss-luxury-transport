-- Corporate account activation foundation.
-- Application approval and account activation are deliberately separate.
create schema if not exists private;
grant usage on schema private to authenticated;

create table if not exists public.corporate_accounts (
  id uuid primary key default gen_random_uuid(),
  source_request_id uuid unique references public.customer_corporate_account_requests(id) on delete set null,
  company_name text not null check (length(trim(company_name)) between 2 and 160),
  contact_person text not null check (length(trim(contact_person)) between 2 and 120),
  business_email text not null check (length(trim(business_email)) between 5 and 254),
  business_phone text not null check (length(trim(business_phone)) between 5 and 40),
  trade_license_number text check (trade_license_number is null or length(trim(trade_license_number)) between 3 and 80),
  estimated_monthly_rides integer not null default 10 check (estimated_monthly_rides between 1 and 5000),
  status text not null default 'active' check (status in ('active','suspended','closed')),
  activated_by uuid references public.profiles(id) on delete set null,
  activated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.corporate_account_members (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.corporate_accounts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  member_role text not null default 'company_admin'
    check (member_role in ('company_admin','booker','viewer')),
  status text not null default 'active' check (status in ('active','suspended')),
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(account_id,user_id)
);

create index if not exists corporate_accounts_status_idx
  on public.corporate_accounts(status,created_at desc);
create index if not exists corporate_account_members_user_idx
  on public.corporate_account_members(user_id,status);
create index if not exists corporate_account_members_account_idx
  on public.corporate_account_members(account_id,status);
create index if not exists corporate_accounts_activated_by_idx
  on public.corporate_accounts(activated_by);
create index if not exists corporate_account_members_invited_by_idx
  on public.corporate_account_members(invited_by);

alter table public.corporate_accounts enable row level security;
alter table public.corporate_account_members enable row level security;

drop policy if exists corporate_accounts_read_member_or_staff on public.corporate_accounts;
create policy corporate_accounts_read_member_or_staff
on public.corporate_accounts for select to authenticated
using (
  public.is_staff()
  or exists (
    select 1 from public.corporate_account_members m
    join public.profiles p on p.id=m.user_id
    where m.account_id=corporate_accounts.id
      and m.user_id=(select auth.uid())
      and m.status='active'
      and p.role='customer'
      and p.is_active is true
  )
);

drop policy if exists corporate_accounts_staff_insert on public.corporate_accounts;
create policy corporate_accounts_staff_insert on public.corporate_accounts
for insert to authenticated with check (public.is_staff());
drop policy if exists corporate_accounts_staff_update on public.corporate_accounts;
create policy corporate_accounts_staff_update on public.corporate_accounts
for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists corporate_accounts_staff_delete on public.corporate_accounts;
create policy corporate_accounts_staff_delete on public.corporate_accounts
for delete to authenticated using (public.is_staff());

drop policy if exists corporate_members_read_self_or_staff on public.corporate_account_members;
create policy corporate_members_read_self_or_staff
on public.corporate_account_members for select to authenticated
using (
  public.is_staff()
  or (
    user_id=(select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id=(select auth.uid()) and p.role='customer' and p.is_active is true
    )
  )
);

drop policy if exists corporate_members_staff_insert on public.corporate_account_members;
create policy corporate_members_staff_insert on public.corporate_account_members
for insert to authenticated with check (public.is_staff());
drop policy if exists corporate_members_staff_update on public.corporate_account_members;
create policy corporate_members_staff_update on public.corporate_account_members
for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists corporate_members_staff_delete on public.corporate_account_members;
create policy corporate_members_staff_delete on public.corporate_account_members
for delete to authenticated using (public.is_staff());

revoke all on public.corporate_accounts from public,anon;
revoke all on public.corporate_account_members from public,anon;
grant select,insert,update,delete on public.corporate_accounts to authenticated;
grant select,insert,update,delete on public.corporate_account_members to authenticated;

create or replace function private.yesboss_activate_corporate_account_impl(p_request_id uuid)
returns table(account_id uuid, account_status text, already_active boolean)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_request public.customer_corporate_account_requests%rowtype;
  v_account_id uuid;
  v_status text;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    where p.id=auth.uid() and p.role in ('admin','manager') and p.is_active is true
  ) then
    raise exception 'Only active YESBOSS Admin or Manager accounts may activate corporate accounts.';
  end if;
  if p_request_id is null then
    raise exception 'A corporate application is required.';
  end if;

  select r.* into v_request
  from public.customer_corporate_account_requests r
  where r.id=p_request_id
  for update;
  if not found then
    raise exception 'Corporate application was not found.';
  end if;
  if v_request.status <> 'approved' then
    raise exception 'Only an approved corporate application can be activated.';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id=v_request.customer_user_id and p.role='customer' and p.is_active is true
  ) then
    raise exception 'The applicant must have an active Customer account before activation.';
  end if;

  select a.id,a.status into v_account_id,v_status
  from public.corporate_accounts a
  where a.source_request_id=v_request.id
  for update;
  if found then
    if not exists (
      select 1 from public.corporate_account_members m
      where m.account_id=v_account_id and m.user_id=v_request.customer_user_id
        and m.member_role='company_admin' and m.status='active'
    ) then
      raise exception 'Corporate account exists but its initial administrator membership needs office review.';
    end if;
    return query select v_account_id,v_status,true;
    return;
  end if;

  insert into public.corporate_accounts (
    source_request_id,company_name,contact_person,business_email,business_phone,
    trade_license_number,estimated_monthly_rides,status,activated_by,activated_at
  ) values (
    v_request.id,v_request.company_name,v_request.contact_person,v_request.business_email,
    v_request.business_phone,v_request.trade_license_number,v_request.estimated_monthly_rides,
    'active',auth.uid(),now()
  ) returning id,status into v_account_id,v_status;

  insert into public.corporate_account_members(account_id,user_id,member_role,status,invited_by)
  values (v_account_id,v_request.customer_user_id,'company_admin','active',auth.uid());

  return query select v_account_id,v_status,false;
end;
$$;

revoke all on function private.yesboss_activate_corporate_account_impl(uuid) from public,anon;
grant execute on function private.yesboss_activate_corporate_account_impl(uuid) to authenticated;

create or replace function public.yesboss_activate_corporate_account(p_request_id uuid)
returns table(account_id uuid, account_status text, already_active boolean)
language sql
security invoker
set search_path = ''
as $$
  select * from private.yesboss_activate_corporate_account_impl(p_request_id);
$$;

revoke all on function public.yesboss_activate_corporate_account(uuid) from public,anon;
grant execute on function public.yesboss_activate_corporate_account(uuid) to authenticated;
