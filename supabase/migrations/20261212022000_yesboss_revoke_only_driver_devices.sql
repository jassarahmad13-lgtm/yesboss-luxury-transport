-- Restrict device revocation to actual Driver profiles.
create or replace function public.yesboss_revoke_driver_device(p_driver_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and lower(p.role) = 'admin'
      and p.is_active = true
  ) then
    raise exception 'Admin access required';
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id = p_driver_user_id
      and lower(p.role) = 'driver'
  ) then
    raise exception 'Driver account not found';
  end if;

  update public.driver_device_access
  set status = 'revoked',
      approved_at = null,
      approved_by = (select auth.uid())
  where user_id = p_driver_user_id;

  if not found then
    raise exception 'Device record not found';
  end if;
end;
$function$;

revoke all on function public.yesboss_revoke_driver_device(uuid) from public;
revoke all on function public.yesboss_revoke_driver_device(uuid) from anon;
grant execute on function public.yesboss_revoke_driver_device(uuid) to authenticated;
