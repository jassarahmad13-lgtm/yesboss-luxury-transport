-- YESBOSS invoice and UAE VAT-ready billing foundation.
create sequence if not exists public.yesboss_invoice_number_seq start 1;
revoke all on public.invoices from anon, authenticated;
grant select, insert, update on public.invoices to authenticated;
revoke all on sequence public.yesboss_invoice_number_seq from anon, authenticated;
grant usage, select on sequence public.yesboss_invoice_number_seq to authenticated;

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique default (
    'YESBOSS-INV-' || to_char(current_date,'YYYYMM') || '-' ||
    lpad(nextval('public.yesboss_invoice_number_seq')::text,6,'0')
  ),
  invoice_date date not null default current_date,
  due_date date,
  customer_id uuid references public.customers(id) on delete set null,
  booking_id uuid references public.bookings(id) on delete set null,
  customer_name text not null check (length(trim(customer_name)) between 2 and 160),
  customer_phone text,
  billing_company text,
  billing_address text,
  description text not null check (length(trim(description)) between 3 and 2000),
  subtotal numeric(12,2) not null check (subtotal >= 0),
  vat_rate numeric(5,2) not null default 5.00 check (vat_rate between 0 and 100),
  vat_amount numeric(12,2) not null check (vat_amount >= 0),
  total_amount numeric(12,2) not null check (total_amount >= 0),
  currency text not null default 'AED' check (currency in ('AED','USD','EUR','GBP')),
  status text not null default 'draft' check (status in ('draft','sent','paid','void')),
  payment_method text,
  payment_reference text,
  paid_at timestamptz,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint invoices_vat_calculation_check
    check (vat_amount = round(subtotal * vat_rate / 100, 2)),
  constraint invoices_total_calculation_check
    check (total_amount = round(subtotal + vat_amount, 2)),
  constraint invoices_due_date_check
    check (due_date is null or due_date >= invoice_date)
);

create index if not exists invoices_date_status_idx on public.invoices(invoice_date desc,status);
create index if not exists invoices_customer_date_idx on public.invoices(customer_id,invoice_date desc) where customer_id is not null;
create index if not exists invoices_booking_idx on public.invoices(booking_id) where booking_id is not null;

alter table public.invoices enable row level security;
drop policy if exists invoices_office_read on public.invoices;
create policy invoices_office_read on public.invoices for select to authenticated
using (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_active=true and p.role in ('admin','manager','staff')));
drop policy if exists invoices_office_insert on public.invoices;
create policy invoices_office_insert on public.invoices for insert to authenticated
with check (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_active=true and p.role in ('admin','manager','staff')));
drop policy if exists invoices_office_update on public.invoices;
create policy invoices_office_update on public.invoices for update to authenticated
using (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_active=true and p.role in ('admin','manager','staff')))
with check (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_active=true and p.role in ('admin','manager','staff')));
grant select,insert,update on public.invoices to authenticated;
