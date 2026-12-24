-- Remove any legacy driver token that is not backed by the currently approved device.
update public.push_device_tokens t
set is_active = false, updated_at = now()
from public.profiles p
where p.id = t.user_id
  and lower(p.role) = 'driver'
  and t.is_active = true
  and (p.is_active = false or not exists (
    select 1
    from public.driver_device_access d
    where d.user_id = p.id
      and d.device_id = t.device_id
      and d.status = 'approved'
  ));

-- SECURITY DEFINER bypasses push_device_tokens RLS, so enforce the driver's
-- approved single-device gate inside the registration RPC itself.
create or replace function public.yesboss_register_push_device_token(
  p_device_id text,
  p_fcm_token text,
  p_platform text default 'android'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_now timestamptz := now();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_device_id is null or length(btrim(p_device_id)) < 1 or length(p_device_id) > 200 then
    raise exception 'Invalid device identifier' using errcode = '22023';
  end if;
  if p_fcm_token is null or length(btrim(p_fcm_token)) < 1 or length(p_fcm_token) > 4096 then
    raise exception 'Invalid FCM token' using errcode = '22023';
  end if;
  if p_platform is null or p_platform not in ('android', 'ios') then
    raise exception 'Invalid platform' using errcode = '22023';
  end if;

  select lower(role) into v_role
  from public.profiles
  where id = v_user_id and is_active = true;

  if v_role is null or v_role not in ('admin', 'manager', 'staff', 'driver') then
    raise exception 'This account cannot register push notifications' using errcode = '42501';
  end if;

  -- SECURITY DEFINER executes outside the caller's RLS context. Do not rely
  -- on push_device_tokens policies to enforce driver-device approval here.
  if v_role = 'driver' and not exists (
    select 1
    from public.driver_device_access d
    where d.user_id = v_user_id
      and d.device_id = p_device_id
      and d.status = 'approved'
  ) then
    raise exception 'Driver device is not approved for push notifications' using errcode = '42501';
  end if;

  -- Preserve shared-installation account switching and refreshed-token cleanup.
  delete from public.push_device_tokens
  where user_id = v_user_id
    and device_id = p_device_id
    and fcm_token <> p_fcm_token;

  insert into public.push_device_tokens (
    user_id, device_id, fcm_token, platform, is_active, updated_at, last_seen_at
  ) values (
    v_user_id, p_device_id, p_fcm_token, p_platform, true, v_now, v_now
  )
  on conflict (fcm_token) do update
  set user_id = excluded.user_id,
      device_id = excluded.device_id,
      platform = excluded.platform,
      is_active = true,
      updated_at = excluded.updated_at,
      last_seen_at = excluded.last_seen_at;
end;
$$;

revoke all on function public.yesboss_register_push_device_token(text, text, text) from public, anon;
grant execute on function public.yesboss_register_push_device_token(text, text, text) to authenticated;


-- A device replacement must not leave the previous installation eligible for pushes.
create or replace function public.yesboss_request_driver_device(p_device_id text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_existing public.driver_device_access%rowtype;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if p_device_id is null or length(trim(p_device_id)) < 16 then raise exception 'Invalid device identifier'; end if;
  select lower(role) into v_role from public.profiles where id = v_uid and is_active = true;
  if v_role is distinct from 'driver' then raise exception 'Only active drivers can register a device'; end if;
  select * into v_existing from public.driver_device_access where user_id = v_uid for update;
  if not found then
    insert into public.driver_device_access(user_id, device_id, status) values (v_uid, p_device_id, 'pending');
    return 'pending';
  end if;
  if v_existing.device_id = p_device_id and v_existing.status = 'approved' then return 'approved'; end if;
  if v_existing.device_id = p_device_id and v_existing.status = 'pending' then return 'pending'; end if;
  if v_existing.status = 'approved' and v_existing.device_id <> p_device_id then return 'blocked'; end if;

  update public.push_device_tokens
  set is_active = false, updated_at = now()
  where user_id = v_uid
    and device_id = v_existing.device_id
    and is_active = true;

  update public.driver_device_access
  set device_id = p_device_id, status = 'pending', requested_at = now(), approved_at = null, approved_by = null
  where user_id = v_uid;
  return 'pending';
end;
$$;

-- Revoking a device immediately removes its FCM tokens from the delivery pool.
create or replace function public.yesboss_revoke_driver_device(p_driver_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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

  update public.push_device_tokens
  set is_active = false, updated_at = now()
  where user_id = p_driver_user_id
    and is_active = true;

  update public.driver_device_access
  set status = 'revoked',
      approved_at = null,
      approved_by = (select auth.uid())
  where user_id = p_driver_user_id;

  if not found then
    raise exception 'Device record not found';
  end if;
end;
$$;

-- Disabling a driver account also deactivates every registered push token.
create or replace function public.yesboss_set_driver_active_status(p_driver_user_id uuid, p_is_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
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

    update public.vehicles
    set driver_id = null
    where driver_id = p_driver_user_id;
  end if;

  update public.profiles
  set is_active = p_is_active
  where id = p_driver_user_id
    and lower(role) = 'driver';

  if p_is_active = false then
    update public.push_device_tokens
    set is_active = false, updated_at = now()
    where user_id = p_driver_user_id
      and is_active = true;
  end if;
end;
$$;
