create or replace function public.rls_auto_enable()
returns event_trigger
language plpgsql
security definer
set search_path = 'pg_catalog'
as $function$
declare
  cmd record;
  tbl name;
begin
  for cmd in
    select *
    from pg_event_trigger_ddl_commands()
    where command_tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      and object_type in ('table','partitioned table')
  loop
    if cmd.schema_name is not null
      and cmd.schema_name = 'public'
      and cmd.schema_name not in ('pg_catalog','information_schema')
      and cmd.schema_name not like 'pg_toast%'
      and cmd.schema_name not like 'pg_temp%'
    then
      begin
        select c.relname into tbl
        from pg_catalog.pg_class c
        where c.oid = cmd.objid;

        execute format(
          'alter table if exists %I.%I enable row level security',
          cmd.schema_name, tbl
        );

        execute format(
          'revoke maintain, truncate, references, trigger on table %I.%I from public, anon, authenticated',
          cmd.schema_name, tbl
        );

        raise log 'rls_auto_enable: enabled RLS and removed elevated API privileges on %', cmd.object_identity;
      exception
        when others then
          raise log 'rls_auto_enable: failed to fully harden %', cmd.object_identity;
      end;
    else
      raise log 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)',
        cmd.object_identity, cmd.schema_name;
    end if;
  end loop;
end;
$function$;
