-- Company billing identity and invoice supplier snapshots.
create table if not exists public.company_settings (
  id smallint primary key default 1 check (id = 1),
  legal_name text not null default 'YESBOSS Luxury Transport LLC',
  trn text,
  registered_address text,
  phone text,
  email text,
  website text,
  default_vat_rate numeric(5,2) not null default 5.00 check (default_vat_rate between 0 and 100),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.company_settings(id,legal_name,default_vat_rate)
values (1,'YESBOSS Luxury Transport LLC',5.00)
on conflict (id) do nothing;

alter table public.invoices
  add column if not exists supplier_legal_name text,
  add column if not exists supplier_trn text,
  add column if not exists supplier_address text,
  add column if not exists supplier_phone text,
  add column if not exists supplier_email text;

alter table public.company_settings enable row level security;
drop policy if exists company_settings_manager_read on public.company_settings;
create policy company_settings_manager_read on public.company_settings for select to authenticated
using (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_active=true and p.role in ('admin','manager')));
drop policy if exists company_settings_admin_insert on public.company_settings;
create policy company_settings_admin_insert on public.company_settings for insert to authenticated
with check (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_active=true and p.role='admin'));
drop policy if exists company_settings_admin_update on public.company_settings;
create policy company_settings_admin_update on public.company_settings for update to authenticated
using (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_active=true and p.role='admin'))
with check (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_active=true and p.role='admin'));
revoke all on public.company_settings from anon, authenticated;
grant select,insert,update on public.company_settings to authenticated;
