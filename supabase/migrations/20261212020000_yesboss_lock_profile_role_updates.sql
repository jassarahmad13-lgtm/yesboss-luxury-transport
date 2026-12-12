-- Prevent direct profile role changes through the Data API.
-- Role grants are performed only through the checked Admin RPC below.

drop policy if exists profiles_staff_update on public.profiles;

create or replace function public.yesboss_set_profile_role(
  p_target_profile_id uuid,
  p_new_role text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor_role text;
  v_target_name text;
begin
  select lower(p.role)
    into v_actor_role
  from public.profiles p
  where p.id = (select auth.uid())
    and p.is_active = true;

  if v_actor_role is distinct from 'admin' then
    raise exception 'Only an active YESBOSS admin can grant Manager access.';
  end if;

  if lower(coalesce(p_new_role, '')) <> 'manager' then
    raise exception 'This action only grants Manager access.';
  end if;

  if p_target_profile_id = (select auth.uid()) then
    raise exception 'You cannot change your own admin role.';
  end if;

  update public.profiles
  set role = 'manager'
  where id = p_target_profile_id
    and is_active = true
    and lower(role) = 'driver'
  returning full_name into v_target_name;

  if not found then
    raise exception 'Active driver profile not found, or the account is already a manager.';
  end if;

  return jsonb_build_object(
    'success', true,
    'profile_name', v_target_name,
    'role', 'manager'
  );
end;
$function$;

revoke all on function public.yesboss_set_profile_role(uuid, text) from public;
revoke all on function public.yesboss_set_profile_role(uuid, text) from anon;
grant execute on function public.yesboss_set_profile_role(uuid, text) to authenticated;
