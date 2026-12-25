-- Company-managed customer booking service catalogue and optional pricing.
create table if not exists public.yesboss_service_catalog (
  id uuid primary key default gen_random_uuid(),
  item_type text not null check (item_type in ('package','extra')),
  code text not null unique check (length(trim(code)) between 2 and 80),
  name text not null check (length(trim(name)) between 2 and 80),
  description text check (description is null or length(description) <= 180),
  features text[] not null default '{}',
  price_mode text not null default 'quote' check (price_mode in ('quote','fixed')),
  price_amount numeric(12,2),
  price_currency text not null default 'AED' check (price_currency in ('AED')),
  active boolean not null default true,
  display_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint yesboss_catalog_price_consistency check (
    (price_mode='quote' and price_amount is null) or
    (price_mode='fixed' and price_amount is not null and price_amount >= 0)
  )
);
create index if not exists yesboss_service_catalog_customer_idx
  on public.yesboss_service_catalog(active,item_type,display_order);
alter table public.yesboss_service_catalog enable row level security;
drop policy if exists yesboss_service_catalog_customer_read on public.yesboss_service_catalog;
create policy yesboss_service_catalog_customer_read on public.yesboss_service_catalog
for select to authenticated using (
  active=true or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_active=true and p.role in ('admin','manager','office'))
);
drop policy if exists yesboss_service_catalog_company_manage on public.yesboss_service_catalog;
create policy yesboss_service_catalog_company_manage on public.yesboss_service_catalog
for all to authenticated using (
  exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_active=true and p.role in ('admin','manager','office'))
) with check (
  exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_active=true and p.role in ('admin','manager','office'))
);
revoke all on public.yesboss_service_catalog from public,anon;
grant select,insert,update,delete on public.yesboss_service_catalog to authenticated;

insert into public.yesboss_service_catalog(item_type,code,name,description,features,price_mode,price_amount,display_order)
values
('package','essential','Essential','Everyday premium chauffeur service',array['Professional chauffeur','Clean, air-conditioned vehicle','Standard luggage assistance'], 'quote',null,10),
('package','business','Business','A convenient option for business travel',array['Professional chauffeur','Business-class vehicle preference','Quiet ride preference','Charging support where equipped'], 'quote',null,20),
('package','first_class','First Class','Signature YESBOSS experience',array['Flagship vehicle preference','Personalized Meet & Greet request','Premium refreshment request','Wi-Fi / comfort extras if available'], 'quote',null,30),
('extra','meet_greet','Meet & Greet','Airport name-board assistance',array[]::text[],'quote',null,110),
('extra','child_seat','Child / Infant Seat','Subject to vehicle and availability',array[]::text[],'quote',null,120),
('extra','female_chauffeur','Female Chauffeur','Subject to availability',array[]::text[],'quote',null,130),
('extra','extra_luggage','Extra Luggage','Additional luggage assistance / capacity',array[]::text[],'quote',null,140),
('extra','quiet_ride','Quiet Ride','Quiet journey preference',array[]::text[],'quote',null,150),
('extra','wifi','Wi-Fi','Where equipped and available',array[]::text[],'quote',null,160)
on conflict(code) do nothing;
