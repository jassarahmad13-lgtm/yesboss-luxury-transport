-- Bulk auto-dispatch must apply the same vehicle-document gate as manual Smart Dispatch.
-- A vehicle is eligible only when both registration and insurance are recorded
-- and valid on the booking date. This migration is idempotent.
do $block$
declare
  v_def text;
  v_old text := 'where vv.status=''active'' and (vv.id=p.vehicle_id or vv.driver_id=p.id)';
  v_new text := 'where vv.status=''active'' and vv.registration_expiry is not null and vv.registration_expiry >= v_date and vv.insurance_expiry is not null and vv.insurance_expiry >= v_date and (vv.id=p.vehicle_id or vv.driver_id=p.id)';
  v_count integer;
begin
  select pg_get_functiondef('public.yesboss_bulk_create_bookings(jsonb,boolean)'::regprocedure)
    into v_def;

  v_count := (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);

  if v_count = 0
     and position('vv.registration_expiry is not null' in v_def) > 0
     and position('vv.insurance_expiry is not null' in v_def) > 0 then
    return;
  end if;

  if v_count <> 2 then
    raise exception 'Expected 2 vehicle eligibility clauses, found %; migration stopped without changing the function', v_count;
  end if;

  v_def := replace(v_def, v_old, v_new);
  execute v_def;
end
$block$;
