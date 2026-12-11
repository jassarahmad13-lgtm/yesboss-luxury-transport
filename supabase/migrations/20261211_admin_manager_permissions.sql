-- YESBOSS: server-enforced admin-only driver account activation.
-- Safe to run repeatedly; the function replaces its previous definition.

create or replace function public.yesboss_set_driver_active_status(
  p_driver_user_id uuid,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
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

  if p_is_active = false and exists (
    select 1
    from public.bookings b
    where b.assigned_driver = p_driver_user_id
      and lower(coalesce(b.status, '')) not in ('completed', 'cancelled')
  ) then
    raise exception 'Driver has active bookings. Reassign or complete them first.';
  end if;

  update public.profiles
  set is_active = p_is_active
  where id = p_driver_user_id
    and lower(role) = 'driver';
end;
$$;

revoke all on function public.yesboss_set_driver_active_status(uuid, boolean) from public;
grant execute on function public.yesboss_set_driver_active_status(uuid, boolean) to authenticated;
