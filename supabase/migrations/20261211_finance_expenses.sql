-- YESBOSS Finance & Expense Management
-- Records business expenses with optional vehicle and driver links.
-- Safe to run repeatedly.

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

create index if not exists expenses_expense_date_idx
  on public.expenses (expense_date desc);
create index if not exists expenses_vehicle_id_idx
  on public.expenses (vehicle_id);
create index if not exists expenses_driver_id_idx
  on public.expenses (driver_id);

alter table public.expenses enable row level security;

drop policy if exists "Active office staff read expenses" on public.expenses;
create policy "Active office staff read expenses"
on public.expenses for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and lower(p.role) in ('admin', 'manager')
      and p.is_active = true
  )
);

drop policy if exists "Active office staff insert expenses" on public.expenses;
create policy "Active office staff insert expenses"
on public.expenses for insert to authenticated
with check (
  created_by = auth.uid()
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and lower(p.role) in ('admin', 'manager')
      and p.is_active = true
  )
);

drop policy if exists "Active office staff update expenses" on public.expenses;
create policy "Active office staff update expenses"
on public.expenses for update to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and lower(p.role) in ('admin', 'manager')
      and p.is_active = true
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and lower(p.role) in ('admin', 'manager')
      and p.is_active = true
  )
);

drop policy if exists "Active office staff delete expenses" on public.expenses;
create policy "Active office staff delete expenses"
on public.expenses for delete to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and lower(p.role) in ('admin', 'manager')
      and p.is_active = true
  )
);

grant select, insert, update, delete on public.expenses to authenticated;
