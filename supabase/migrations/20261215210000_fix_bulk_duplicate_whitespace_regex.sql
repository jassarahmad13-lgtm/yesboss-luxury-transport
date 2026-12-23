-- Fix the duplicate fingerprint whitespace regex in the live bulk booking RPC.
-- The previous function body contained a double-escaped \s pattern, which
-- matched a literal backslash plus "s" instead of whitespace in PostgreSQL.
do $migration$
declare
  v_def text;
  v_double_escaped text := E'\\\\s+';
  v_single_escaped text := E'\\s+';
begin
  select pg_get_functiondef(
    'public.yesboss_bulk_create_bookings(jsonb,boolean)'::regprocedure
  ) into v_def;

  if position(v_double_escaped in v_def) > 0 then
    v_def := replace(v_def, v_double_escaped, v_single_escaped);
    execute v_def;
  elsif position(v_single_escaped in v_def) > 0 then
    -- Already corrected; keep this migration safe to re-run.
    return;
  else
    raise exception 'Bulk booking duplicate fingerprint regex did not match the expected function definition';
  end if;
end
$migration$;
