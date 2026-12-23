-- YESBOSS monthly driver payroll and finance-ledger integration.
create table if not exists public.driver_payroll (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles(id) on delete restrict,
  pay_period date not null,
  basic_salary numeric(12,2) not null default 0 check (basic_salary >= 0),
  trip_commission numeric(12,2) not null default 0 check (trip_commission >= 0),
  bonus numeric(12,2) not null default 0 check (bonus >= 0),
  deductions numeric(12,2) not null default 0 check (deductions >= 0),
  advances numeric(12,2) not null default 0 check (advances >= 0),
  net_payable numeric(12,2) not null default 0 check (net_payable >= 0),
  amount_paid numeric(12,2) not null default 0 check (amount_paid >= 0 and amount_paid <= net_payable),
  notes text,
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_at timestamptz not null default now(),
  constraint driver_payroll_driver_period_unique unique(driver_id,pay_period)
);
create index if not exists driver_payroll_period_idx on public.driver_payroll(pay_period desc);
alter table public.driver_payroll enable row level security;
drop policy if exists driver_payroll_admin_select on public.driver_payroll;
create policy driver_payroll_admin_select on public.driver_payroll for select to authenticated
using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.is_active=true));
drop policy if exists driver_payroll_admin_insert on public.driver_payroll;
create policy driver_payroll_admin_insert on public.driver_payroll for insert to authenticated
with check (created_by=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.is_active=true));
drop policy if exists driver_payroll_admin_update on public.driver_payroll;
create policy driver_payroll_admin_update on public.driver_payroll for update to authenticated
using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.is_active=true))
with check (created_by=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.is_active=true));

create or replace function public.yesboss_save_driver_payroll(
  p_driver_id uuid, p_pay_period date, p_basic_salary numeric,
  p_trip_commission numeric, p_bonus numeric, p_deductions numeric,
  p_advances numeric, p_amount_paid numeric, p_notes text default null
) returns uuid
language plpgsql security invoker set search_path=''
as $function$
declare
  v_period date := date_trunc('month',p_pay_period)::date;
  v_net numeric(12,2);
  v_old_paid numeric(12,2) := 0;
  v_id uuid;
  v_driver_name text;
  v_delta numeric(12,2);
begin
  if auth.uid() is null or not exists(
    select 1 from public.profiles p where p.id=auth.uid() and p.role='admin' and p.is_active=true
  ) then raise exception 'Active administrator access required'; end if;
  if p_driver_id is null or p_pay_period is null then raise exception 'Choose a driver and salary month'; end if;
  if least(p_basic_salary,p_trip_commission,p_bonus,p_deductions,p_advances,p_amount_paid) < 0 then
    raise exception 'Payroll amounts cannot be negative';
  end if;
  v_net := round(p_basic_salary+p_trip_commission+p_bonus-p_deductions-p_advances,2);
  if v_net < 0 or p_amount_paid > v_net then raise exception 'Paid amount cannot exceed net salary'; end if;
  select coalesce(amount_paid,0) into v_old_paid from public.driver_payroll
    where driver_id=p_driver_id and pay_period=v_period for update;
  v_old_paid := coalesce(v_old_paid,0);
  if p_amount_paid < v_old_paid then raise exception 'Paid amount cannot be reduced here; use an adjustment entry in Finance'; end if;
  select full_name into v_driver_name from public.profiles where id=p_driver_id and role='driver' and is_active=true;
  if v_driver_name is null then raise exception 'Active driver not found'; end if;
  insert into public.driver_payroll(driver_id,pay_period,basic_salary,trip_commission,bonus,deductions,advances,net_payable,amount_paid,notes,created_by,updated_at)
  values(p_driver_id,v_period,p_basic_salary,p_trip_commission,p_bonus,p_deductions,p_advances,v_net,p_amount_paid,nullif(trim(p_notes),''),auth.uid(),now())
  on conflict(driver_id,pay_period) do update set
    basic_salary=excluded.basic_salary,trip_commission=excluded.trip_commission,
    bonus=excluded.bonus,deductions=excluded.deductions,advances=excluded.advances,
    net_payable=excluded.net_payable,amount_paid=excluded.amount_paid,
    notes=excluded.notes,created_by=auth.uid(),updated_at=now()
  returning id into v_id;
  v_delta := round(p_amount_paid-v_old_paid,2);
  if v_delta > 0 then
    insert into public.finance_transactions(transaction_date,transaction_type,category,amount,description,counterparty,driver_id,payment_method,reference_number,created_by)
    values(current_date,'driver_payout','Driver Salary',v_delta,'Salary payment for '||to_char(v_period,'YYYY-MM'),v_driver_name,p_driver_id,'Bank Transfer','PAY-'||to_char(v_period,'YYYYMM')||'-'||substr(v_id::text,1,8),auth.uid());
  end if;
  return v_id;
end;
$function$;
revoke all on function public.yesboss_save_driver_payroll(uuid,date,numeric,numeric,numeric,numeric,numeric,numeric,text) from public;
revoke all on function public.yesboss_save_driver_payroll(uuid,date,numeric,numeric,numeric,numeric,numeric,numeric,text) from anon;
grant execute on function public.yesboss_save_driver_payroll(uuid,date,numeric,numeric,numeric,numeric,numeric,numeric,text) to authenticated;

