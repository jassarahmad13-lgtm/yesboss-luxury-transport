-- Serialize concurrent shift writes per driver and reject overlapping active shifts.
create or replace function public.enforce_driver_shift_no_overlap()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.status in ('scheduled', 'confirmed') then
    perform pg_advisory_xact_lock(hashtextextended(new.driver_id::text, 0));
    if exists (
      select 1
      from public.driver_shifts s
      where s.driver_id = new.driver_id
        and s.status in ('scheduled', 'confirmed')
        and s.id is distinct from new.id
        and tstzrange(s.shift_start, s.shift_end, '[)')
            && tstzrange(new.shift_start, new.shift_end, '[)')
    ) then
      raise exception 'This driver already has an overlapping scheduled or confirmed shift.'
        using errcode = '23P01';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists driver_shifts_prevent_overlap on public.driver_shifts;
create trigger driver_shifts_prevent_overlap
before insert or update of driver_id, shift_start, shift_end, status
on public.driver_shifts
for each row execute function public.enforce_driver_shift_no_overlap();

comment on function public.enforce_driver_shift_no_overlap()
is 'Prevents concurrent overlapping scheduled/confirmed shifts for one driver.';
