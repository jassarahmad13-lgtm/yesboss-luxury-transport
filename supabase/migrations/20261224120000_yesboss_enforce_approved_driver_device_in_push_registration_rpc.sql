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
