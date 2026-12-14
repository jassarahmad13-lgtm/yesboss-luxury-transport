-- Store provider-specific identifiers on each vehicle for accurate statement reconciliation.
alter table public.vehicles
  add column if not exists salik_tag_reference text,
  add column if not exists fuel_card_reference text;

create index if not exists vehicles_salik_tag_reference_idx
  on public.vehicles (salik_tag_reference)
  where salik_tag_reference is not null;

create index if not exists vehicles_fuel_card_reference_idx
  on public.vehicles (fuel_card_reference)
  where fuel_card_reference is not null;
