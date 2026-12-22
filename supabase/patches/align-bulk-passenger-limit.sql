-- Reviewable, opt-in production patch for the existing bulk booking RPC.
-- Do NOT run against production until the company approves the Stage 2 deployment.
-- This preserves the deployed function body and changes only the passenger upper bound.
begin;
do $patch$
declare
  v_definition text;
begin
  v_definition := pg_get_functiondef('public.yesboss_bulk_create_bookings(jsonb,boolean)'::regprocedure);
  if position('v_passenger_count > 50' in v_definition) = 0 then
    raise exception 'Expected current passenger-count guard was not found; stop and review the live function before applying.';
  end if;
  v_definition := replace(v_definition,
    'v_passenger_count > 50',
    'v_passenger_count > 20');
  v_definition := replace(v_definition,
    'passenger count must be between 1 and 50',
    'passenger count must be between 1 and 20');
  execute v_definition;
end
$patch$;
commit;
