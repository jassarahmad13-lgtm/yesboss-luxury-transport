create table if not exists public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  transaction_date date not null default current_date,
  transaction_type text not null check (transaction_type in ('income','bill','driver_payout','refund','other')),
  category text not null check (length(trim(category)) between 2 and 80),
  amount numeric(12,2) not null check (amount > 0),
  description text not null check (length(trim(description)) between 2 and 500),
  counterparty text,
  payment_method text not null default 'Cash',
  booking_id uuid references public.bookings(id) on delete set null,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  driver_id uuid references public.profiles(id) on delete set null,
  reference_number text,
  notes text,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
create index if not exists finance_transactions_date_type_idx on public.finance_transactions(transaction_date desc, transaction_type);
create index if not exists finance_transactions_driver_idx on public.finance_transactions(driver_id, transaction_date desc);
alter table public.finance_transactions enable row level security;
drop policy if exists finance_transactions_staff_select on public.finance_transactions;
create policy finance_transactions_staff_select on public.finance_transactions for select to authenticated using (public.is_staff());
drop policy if exists finance_transactions_staff_insert on public.finance_transactions;
create policy finance_transactions_staff_insert on public.finance_transactions for insert to authenticated with check (created_by = (select auth.uid()) and public.is_staff());
drop policy if exists finance_transactions_staff_update on public.finance_transactions;
create policy finance_transactions_staff_update on public.finance_transactions for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists finance_transactions_staff_delete on public.finance_transactions;
create policy finance_transactions_staff_delete on public.finance_transactions for delete to authenticated using (public.is_staff());

create table if not exists public.fuel_logs (
  id uuid primary key default gen_random_uuid(),
  fuel_date date not null default current_date,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  driver_id uuid references public.profiles(id) on delete set null,
  quantity_liters numeric(10,2) check (quantity_liters is null or quantity_liters > 0),
  amount numeric(12,2) not null check (amount > 0),
  odometer_km numeric(12,1) check (odometer_km is null or odometer_km >= 0),
  station text,
  payment_method text not null default 'Card',
  receipt_url text,
  notes text,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
create index if not exists fuel_logs_vehicle_date_idx on public.fuel_logs(vehicle_id, fuel_date desc);
alter table public.fuel_logs enable row level security;
drop policy if exists fuel_logs_staff_all on public.fuel_logs;
create policy fuel_logs_staff_all on public.fuel_logs for all to authenticated using (public.is_staff()) with check (public.is_staff() and created_by = (select auth.uid()));

create table if not exists public.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  service_date date not null default current_date,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  service_type text not null check (length(trim(service_type)) between 2 and 100),
  amount numeric(12,2) not null default 0 check (amount >= 0),
  odometer_km numeric(12,1) check (odometer_km is null or odometer_km >= 0),
  workshop text,
  next_service_date date,
  notes text,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
create index if not exists maintenance_records_vehicle_date_idx on public.maintenance_records(vehicle_id, service_date desc);
alter table public.maintenance_records enable row level security;
drop policy if exists maintenance_records_staff_all on public.maintenance_records;
create policy maintenance_records_staff_all on public.maintenance_records for all to authenticated using (public.is_staff()) with check (public.is_staff() and created_by = (select auth.uid()));
