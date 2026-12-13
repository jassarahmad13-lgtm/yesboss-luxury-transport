alter table public.vehicles
  add column if not exists ownership_type text not null default 'company'
    check (ownership_type in ('company','leased','third_party')),
  add column if not exists owner_name text,
  add column if not exists registration_expiry date,
  add column if not exists insurance_expiry date,
  add column if not exists insurance_provider text;
