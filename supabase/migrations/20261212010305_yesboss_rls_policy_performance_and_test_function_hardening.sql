-- YESBOSS: preserve all existing policy logic while evaluating auth.uid() once per query.
do $$
declare
  p record;
  v_cmd text;
  v_using text;
  v_check text;
  v_roles text;
begin
  for p in
    select schemaname, tablename, policyname, cmd, roles, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (coalesce(qual,'') || coalesce(with_check,'')) like '%auth.uid()%'
  loop
    v_cmd := case p.cmd
      when 'ALL' then 'all'
      when 'SELECT' then 'select'
      when 'INSERT' then 'insert'
      when 'UPDATE' then 'update'
      when 'DELETE' then 'delete'
    end;
    v_roles := array_to_string(p.roles, ', ');
    v_using := case when p.qual is not null
      then ' using (' || regexp_replace(p.qual, 'auth\.uid\(\)', '(select auth.uid())', 'g') || ')'
      else '' end;
    v_check := case when p.with_check is not null
      then ' with check (' || regexp_replace(p.with_check, 'auth\.uid\(\)', '(select auth.uid())', 'g') || ')'
      else '' end;

    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    execute format(
      'create policy %I on %I.%I as permissive for %s to %s%s%s',
      p.policyname, p.schemaname, p.tablename, v_cmd, v_roles, v_using, v_check
    );
  end loop;
end;
$$;

-- These diagnostic functions are not needed by the app API.
alter function public.yesboss_test() set search_path = pg_catalog;
alter function public.yesboss_driver_test() set search_path = pg_catalog;
revoke all on function public.yesboss_test() from public, anon, authenticated;
revoke all on function public.yesboss_driver_test() from public, anon, authenticated;
