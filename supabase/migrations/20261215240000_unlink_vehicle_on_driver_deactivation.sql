-- Keep the driver directory and vehicle register consistent when an account is deactivated.
-- The existing RPC already blocks deactivation while the driver has unfinished bookings.
-- This additionally unlinks an idle driver's vehicle in the same transaction so an inactive
-- driver can never remain the assigned fleet driver.

create or replace function public.yesboss_set_driver_active_status(
  p_driver_user_id uuid,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_admin_ok boolean;
  v_driver_role text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select (lower(p.role) = 'admin' and p.is_active = true)
    into v_admin_ok
  from public.profiles p
  where p.id = auth.uid();

  if coalesce(v_admin_ok, false) is not true then
    raise exception 'Admin access required';
  end if;

  if p_driver_user_id is null or p_is_active is null then
    raise exception 'A driver and valid active status are required';
  end if;

  select lower(p.role)
    into v_driver_role
  from public.profiles p
  where p.id = p_driver_user_id
  for update;

  if v_driver_role is distinct from 'driver' then
    raise exception 'Driver account not found';
  end if;

  if p_is_active = false then
    if exists (
      select 1
      from public.bookings b
      where b.assigned_driver = p_driver_user_id
        and lower(coalesce(b.status, '')) not in ('completed', 'cancelled')
    ) then
      raise exception 'Driver has active bookings. Reassign or complete them first.';
    end if;

    -- The vehicle trigger clears profiles.vehicle_id when driver_id is removed.
    update public.vehicles
    set driver_id = null
    where driver_id = p_driver_user_id;
  end if;

  update public.profiles
  set is_active = p_is_active
  where id = p_driver_user_id
    and lower(role) = 'driver';
end;
$$;

revoke all on function public.yesboss_set_driver_active_status(uuid, boolean) from public, anon;
grant execute on function public.yesboss_set_driver_active_status(uuid, boolean) to authenticated;
