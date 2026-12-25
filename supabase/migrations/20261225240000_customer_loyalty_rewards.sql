-- YESBOSS customer loyalty wallet, invoice earning ledger and reviewed redemptions.
create table if not exists public.customer_loyalty_settings (
  id boolean primary key default true check (id = true),
  active boolean not null default false,
  points_per_aed numeric(10,2) not null default 0 check (points_per_aed >= 0 and points_per_aed <= 10000),
  redemption_aed_per_point numeric(12,4) not null default 0 check (redemption_aed_per_point >= 0 and redemption_aed_per_point <= 100),
  minimum_redemption_points integer not null default 0 check (minimum_redemption_points >= 0),
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);
insert into public.customer_loyalty_settings(id,active,points_per_aed,redemption_aed_per_point,minimum_redemption_points)
values(true,false,0,0,0) on conflict(id) do nothing;

create table if not exists public.customer_loyalty_ledger (
  id uuid primary key default gen_random_uuid(),
  customer_user_id uuid not null references public.profiles(id) on delete cascade,
  points_delta integer not null check (points_delta <> 0),
  event_type text not null check (event_type in ('earned','reversed','redeemed','adjustment')),
  description text not null default '',
  source_invoice_id uuid references public.invoices(id),
  redemption_request_id uuid,
  created_at timestamptz not null default now()
);
create unique index if not exists customer_loyalty_ledger_invoice_event_uidx
  on public.customer_loyalty_ledger(source_invoice_id,event_type) where source_invoice_id is not null;
create unique index if not exists customer_loyalty_ledger_redemption_uidx
  on public.customer_loyalty_ledger(redemption_request_id) where redemption_request_id is not null;
create index if not exists customer_loyalty_ledger_customer_created_idx
  on public.customer_loyalty_ledger(customer_user_id,created_at desc);

create table if not exists public.customer_loyalty_redemption_requests (
  id uuid primary key default gen_random_uuid(),
  customer_user_id uuid not null references public.profiles(id) on delete cascade,
  points_requested integer not null check (points_requested > 0),
  estimated_aed_value numeric(12,2) not null check (estimated_aed_value > 0),
  status text not null default 'pending' check (status in ('pending','approved','declined')),
  review_notes text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists customer_loyalty_redemption_customer_idx
  on public.customer_loyalty_redemption_requests(customer_user_id,created_at desc);

alter table public.customer_loyalty_settings enable row level security;
alter table public.customer_loyalty_ledger enable row level security;
alter table public.customer_loyalty_redemption_requests enable row level security;
revoke all on public.customer_loyalty_settings from public,anon,authenticated;
grant select,insert,update on public.customer_loyalty_settings to authenticated;
drop policy if exists customer_loyalty_settings_staff_all on public.customer_loyalty_settings;
create policy customer_loyalty_settings_staff_all on public.customer_loyalty_settings
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

revoke all on public.customer_loyalty_ledger from public,anon,authenticated;
grant select on public.customer_loyalty_ledger to authenticated;
drop policy if exists customer_loyalty_ledger_customer_or_staff_select on public.customer_loyalty_ledger;
create policy customer_loyalty_ledger_customer_or_staff_select on public.customer_loyalty_ledger
  for select to authenticated using (customer_user_id=(select auth.uid()) or public.is_staff());

revoke all on public.customer_loyalty_redemption_requests from public,anon,authenticated;
grant select on public.customer_loyalty_redemption_requests to authenticated;
drop policy if exists customer_loyalty_redemption_customer_or_staff_select on public.customer_loyalty_redemption_requests;
create policy customer_loyalty_redemption_customer_or_staff_select on public.customer_loyalty_redemption_requests
  for select to authenticated using (customer_user_id=(select auth.uid()) or public.is_staff());

create or replace function public.yesboss_process_customer_loyalty_invoice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer_id uuid;
  v_points integer;
  v_earned integer;
begin
  select r.customer_user_id into v_customer_id
  from public.customer_booking_requests r
  where r.linked_booking_id=new.booking_id
  order by r.created_at desc limit 1;

  if new.status='paid' and v_customer_id is not null then
    if exists(select 1 from public.profiles p where p.id=v_customer_id and p.role='customer' and p.is_active=true)
       and not exists(select 1 from public.customer_loyalty_ledger l where l.source_invoice_id=new.id and l.event_type='earned') then
      select case when s.active and s.points_per_aed>0
        then floor(greatest(coalesce(new.total_amount,0),0)*s.points_per_aed)::integer else 0 end
      into v_points from public.customer_loyalty_settings s where s.id=true;
      if coalesce(v_points,0)>0 then
        insert into public.customer_loyalty_ledger(customer_user_id,points_delta,event_type,description,source_invoice_id)
        values(v_customer_id,v_points,'earned','Points earned on paid invoice '||coalesce(new.invoice_number,new.id::text),new.id)
        on conflict do nothing;
      end if;
    end if;
  elsif new.status='void' and v_customer_id is not null then
    select l.points_delta into v_earned from public.customer_loyalty_ledger l
      where l.source_invoice_id=new.id and l.event_type='earned' limit 1;
    if coalesce(v_earned,0)>0 and not exists(
      select 1 from public.customer_loyalty_ledger l where l.source_invoice_id=new.id and l.event_type='reversed'
    ) then
      insert into public.customer_loyalty_ledger(customer_user_id,points_delta,event_type,description,source_invoice_id)
      values(v_customer_id,-v_earned,'reversed','Reversal for voided invoice '||coalesce(new.invoice_number,new.id::text),new.id)
      on conflict do nothing;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists invoices_customer_loyalty_points on public.invoices;
create trigger invoices_customer_loyalty_points
after insert or update of status,total_amount,booking_id on public.invoices
for each row execute function public.yesboss_process_customer_loyalty_invoice();

create or replace function public.yesboss_customer_loyalty_wallet()
returns table(
  points_balance bigint,lifetime_earned bigint,program_active boolean,
  points_per_aed numeric,redemption_aed_per_point numeric,minimum_redemption_points integer
)
language plpgsql security definer set search_path=''
stable
as $$
declare v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null or not exists(select 1 from public.profiles p where p.id=v_user_id and p.role='customer' and p.is_active=true) then
    raise exception 'An active customer account is required.';
  end if;
  return query
  select coalesce((select sum(l.points_delta)::bigint from public.customer_loyalty_ledger l where l.customer_user_id=v_user_id),0),
    coalesce((select sum(l.points_delta)::bigint from public.customer_loyalty_ledger l where l.customer_user_id=v_user_id and l.event_type='earned'),0),
    s.active,s.points_per_aed,s.redemption_aed_per_point,s.minimum_redemption_points
  from public.customer_loyalty_settings s where s.id=true;
end;
$$;

create or replace function public.yesboss_customer_request_loyalty_redemption(p_points integer)
returns uuid
language plpgsql security definer set search_path=''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_settings public.customer_loyalty_settings%rowtype;
  v_balance bigint;
  v_request_id uuid;
  v_value numeric(12,2);
begin
  if v_user_id is null or not exists(select 1 from public.profiles p where p.id=v_user_id and p.role='customer' and p.is_active=true) then
    raise exception 'An active customer account is required.';
  end if;
  if p_points is null or p_points<=0 then raise exception 'Enter a valid number of points.'; end if;
  select * into v_settings from public.customer_loyalty_settings where id=true;
  if not found or not v_settings.active or v_settings.redemption_aed_per_point<=0 then
    raise exception 'Rewards redemption is not currently enabled by YESBOSS.';
  end if;
  if p_points<v_settings.minimum_redemption_points then
    raise exception 'The minimum redemption is % points.',v_settings.minimum_redemption_points;
  end if;
  select coalesce(sum(l.points_delta),0) into v_balance from public.customer_loyalty_ledger l
    where l.customer_user_id=v_user_id;
  if exists(select 1 from public.customer_loyalty_redemption_requests r where r.customer_user_id=v_user_id and r.status='pending') then
    raise exception 'You already have a pending rewards redemption request.';
  end if;
  if p_points>v_balance then raise exception 'Your available points balance is not sufficient.'; end if;
  v_value:=round(p_points*v_settings.redemption_aed_per_point,2);
  if v_value<=0 then raise exception 'The selected points do not have a redeemable value.'; end if;
  insert into public.customer_loyalty_redemption_requests(customer_user_id,points_requested,estimated_aed_value)
    values(v_user_id,p_points,v_value) returning id into v_request_id;
  return v_request_id;
end;
$$;

create or replace function public.yesboss_office_customer_loyalty_redemptions()
returns table(
  request_id uuid,customer_user_id uuid,customer_name text,points_requested integer,
  estimated_aed_value numeric,status text,review_notes text,created_at timestamptz
)
language plpgsql security definer set search_path=''
stable
as $$
begin
  if auth.uid() is null or not public.is_staff() then raise exception 'Only active YESBOSS staff can review rewards requests.'; end if;
  return query
  select r.id,r.customer_user_id,coalesce(p.full_name,'Customer'),r.points_requested,
    r.estimated_aed_value,r.status,r.review_notes,r.created_at
  from public.customer_loyalty_redemption_requests r
  left join public.profiles p on p.id=r.customer_user_id
  order by r.created_at desc limit 300;
end;
$$;

create or replace function public.yesboss_review_customer_loyalty_redemption(
  p_request_id uuid,p_status text,p_review_notes text default null
)
returns boolean
language plpgsql security definer set search_path=''
as $$
declare v_request public.customer_loyalty_redemption_requests%rowtype; v_balance bigint;
begin
  if auth.uid() is null or not public.is_staff() then raise exception 'Only active YESBOSS staff can review rewards requests.'; end if;
  if p_status not in ('approved','declined') then raise exception 'Choose approved or declined.'; end if;
  select * into v_request from public.customer_loyalty_redemption_requests
    where id=p_request_id and status='pending' for update;
  if not found then raise exception 'This rewards request is no longer pending.'; end if;
  if p_status='approved' then
    perform 1 from public.profiles where id=v_request.customer_user_id for update;
    select coalesce(sum(l.points_delta),0) into v_balance from public.customer_loyalty_ledger l
      where l.customer_user_id=v_request.customer_user_id;
    if v_balance<v_request.points_requested then raise exception 'Customer no longer has enough points for this redemption.'; end if;
    insert into public.customer_loyalty_ledger(customer_user_id,points_delta,event_type,description,redemption_request_id)
      values(v_request.customer_user_id,-v_request.points_requested,'redeemed',
        'Rewards redemption approved · estimated AED '||to_char(v_request.estimated_aed_value,'FM999999990.00'),v_request.id);
  end if;
  update public.customer_loyalty_redemption_requests
    set status=p_status,review_notes=nullif(left(trim(coalesce(p_review_notes,'')),1000),''),
        reviewed_by=(select auth.uid()),reviewed_at=now()
    where id=v_request.id;
  return true;
end;
$$;

revoke all on function public.yesboss_process_customer_loyalty_invoice() from public,anon,authenticated;
revoke all on function public.yesboss_customer_loyalty_wallet() from public,anon;
grant execute on function public.yesboss_customer_loyalty_wallet() to authenticated;
revoke all on function public.yesboss_customer_request_loyalty_redemption(integer) from public,anon;
grant execute on function public.yesboss_customer_request_loyalty_redemption(integer) to authenticated;
revoke all on function public.yesboss_office_customer_loyalty_redemptions() from public,anon;
grant execute on function public.yesboss_office_customer_loyalty_redemptions() to authenticated;
revoke all on function public.yesboss_review_customer_loyalty_redemption(uuid,text,text) from public,anon;
grant execute on function public.yesboss_review_customer_loyalty_redemption(uuid,text,text) to authenticated;
