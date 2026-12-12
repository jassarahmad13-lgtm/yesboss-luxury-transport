-- YESBOSS Vehicle Management fields
-- Safe to run more than once; existing vehicle records remain intact.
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
