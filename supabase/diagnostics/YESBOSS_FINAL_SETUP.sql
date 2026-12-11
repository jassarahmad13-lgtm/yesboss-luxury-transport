-- YESBOSS FINAL DATABASE SETUP
-- Run this entire script once in Supabase SQL Editor.
-- Idempotent: safe to run again if some objects already exist.

-- 1) Vehicle management fields
alter table public.vehicles
  add column if not exists vehicle_type text not null default 'Sedan',
  add column if not exists color text not null default 'Black',
  add column if not exists status text not null default 'active';

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.vehicles'::regclass and conname = 'vehicles_vehicle_type_check') then
    alter table public.vehicles add constraint vehicles_vehicle_type_check check (vehicle_type in ('Sedan', 'SUV', 'Van'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.vehicles'::regclass and conname = 'vehicles_status_check') then
    alter table public.vehicles add constraint vehicles_status_check check (status in ('active', 'inactive'));
  end if;
end $$;

-- 2) Finance and expenses
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  expense_date date not null default current_date,
  category text not null,
  amount numeric(12,2) not null check (amount > 0),
  description text not null,
  vendor text,
  payment_method text not null default 'Cash',
  vehicle_id uuid references public.vehicles(id) on delete set null,
  driver_id uuid references public.profiles(id) on delete set null,
  notes text,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
create index if not exists expenses_expense_date_idx on public.expenses (expense_date desc);
create index if not exists expenses_vehicle_id_idx on public.expenses (vehicle_id);
create index if not exists expenses_driver_id_idx on public.expenses (driver_id);
alter table public.expenses enable row level security;

drop policy if exists "Active office staff read expenses" on public.expenses;
create policy "Active office staff read expenses" on public.expenses for select to authenticated
using (exists (select 1 from public.profiles p where p.id = auth.uid() and lower(p.role) in ('admin','manager') and p.is_active = true));

drop policy if exists "Active office staff insert expenses" on public.expenses;
create policy "Active office staff insert expenses" on public.expenses for insert to authenticated
with check (created_by = auth.uid() and exists (select 1 from public.profiles p where p.id = auth.uid() and lower(p.role) in ('admin','manager') and p.is_active = true));

drop policy if exists "Active office staff update expenses" on public.expenses;
create policy "Active office staff update expenses" on public.expenses for update to authenticated
using (exists (select 1 from public.profiles p where p.id = auth.uid() and lower(p.role) in ('admin','manager') and p.is_active = true))
with check (exists (select 1 from public.profiles p where p.id = auth.uid() and lower(p.role) in ('admin','manager') and p.is_active = true));

drop policy if exists "Active office staff delete expenses" on public.expenses;
create policy "Active office staff delete expenses" on public.expenses for delete to authenticated
using (exists (select 1 from public.profiles p where p.id = auth.uid() and lower(p.role) in ('admin','manager') and p.is_active = true));
grant select, insert, update, delete on public.expenses to authenticated;

-- 3) Admin-only driver activation/deactivation
create or replace function public.yesboss_set_driver_active_status(p_driver_user_id uuid, p_is_active boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and lower(p.role) = 'admin' and p.is_active = true) then
    raise exception 'Admin access required';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_driver_user_id and lower(p.role) = 'driver') then
    raise exception 'Driver account not found';
  end if;
  if p_is_active = false and exists (
    select 1 from public.bookings b where b.assigned_driver = p_driver_user_id
    and lower(coalesce(b.status,'')) not in ('completed','cancelled')
  ) then raise exception 'Driver has active bookings. Reassign or complete them first.'; end if;
  update public.profiles set is_active = p_is_active where id = p_driver_user_id and lower(role) = 'driver';
end;
$$;
revoke all on function public.yesboss_set_driver_active_status(uuid, boolean) from public;
grant execute on function public.yesboss_set_driver_active_status(uuid, boolean) to authenticated;

-- 4) Live booking updates (if Supabase Realtime publication exists)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'bookings') then
    alter publication supabase_realtime add table public.bookings;
  end if;
end $$;
