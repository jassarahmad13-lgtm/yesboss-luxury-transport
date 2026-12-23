alter table public.maintenance_records
  add column if not exists next_service_odometer_km numeric(12,1);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.maintenance_records'::regclass
      and conname = 'maintenance_records_next_service_odometer_nonnegative'
  ) then
    alter table public.maintenance_records
      add constraint maintenance_records_next_service_odometer_nonnegative
      check (next_service_odometer_km is null or next_service_odometer_km >= 0);
  end if;
end $$;

create index if not exists maintenance_records_next_service_odometer_idx
  on public.maintenance_records(next_service_odometer_km)
  where next_service_odometer_km is not null;

comment on column public.maintenance_records.next_service_odometer_km is
  'Odometer threshold for the next preventive service; evaluated against latest recorded vehicle odometer.';
