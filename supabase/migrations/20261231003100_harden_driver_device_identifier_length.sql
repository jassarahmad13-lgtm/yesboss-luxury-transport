create or replace function public.yesboss_request_driver_device(p_device_id text)
returns text
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_device_id text := btrim(coalesce(p_device_id, ''));
  v_existing public.driver_device_access%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if length(v_device_id) < 16 or length(v_device_id) > 200 then
    raise exception 'Invalid device identifier';
  end if;

  select lower(role) into v_role
  from public.profiles
  where id = v_uid and is_active = true;

  if v_role is distinct from 'driver' then
    raise exception 'Only active drivers can register a device';
  end if;

  select * into v_existing
  from public.driver_device_access
  where user_id = v_uid
  for update;

  if not found then
    insert into public.driver_device_access(user_id, device_id, status)
    values (v_uid, v_device_id, 'pending');
    return 'pending';
  end if;

  if v_existing.device_id = v_device_id and v_existing.status = 'approved' then
    return 'approved';
  end if;

  if v_existing.device_id = v_device_id and v_existing.status = 'pending' then
    return 'pending';
  end if;

  if v_existing.status = 'approved' and v_existing.device_id <> v_device_id then
    return 'blocked';
  end if;

  update public.push_device_tokens
  set is_active = false, updated_at = now()
  where user_id = v_uid
    and device_id = v_existing.device_id
    and is_active = true;

  update public.driver_device_access
  set device_id = v_device_id,
      status = 'pending',
      requested_at = now(),
      approved_at = null,
      approved_by = null
  where user_id = v_uid;

  return 'pending';
end;
$function$;
