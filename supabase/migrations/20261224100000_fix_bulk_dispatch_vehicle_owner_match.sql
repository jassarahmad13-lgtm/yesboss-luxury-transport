-- Keep bulk dispatch vehicle selection consistent with the booking assignment trigger.
-- The trigger requires vehicles.driver_id = bookings.assigned_driver. The previous
-- predicate also admitted a driver's profile.vehicle_id even when that vehicle was
-- owned by a different driver, causing the booking insert to fail at the trigger.
do $$
declare
  v_definition text;
  v_old_predicate constant text := '(vv.id=p.vehicle_id or vv.driver_id=p.id)';
  v_new_predicate constant text := 'vv.driver_id = p.id';
  v_occurrences integer;
begin
  select pg_get_functiondef('public.yesboss_bulk_create_bookings(jsonb,boolean)'::regprocedure)
    into v_definition;

  if v_definition is null then
    raise exception 'Bulk booking dispatch function was not found';
  end if;

  v_occurrences :=
    (length(v_definition) - length(replace(v_definition, v_old_predicate, '')))
    / length(v_old_predicate);

  if v_occurrences <> 2 then
    raise exception 'Expected exactly two legacy vehicle-owner predicates, found %', v_occurrences;
  end if;

  v_definition := replace(v_definition, v_old_predicate, v_new_predicate);
  execute v_definition;
end;
$$;
