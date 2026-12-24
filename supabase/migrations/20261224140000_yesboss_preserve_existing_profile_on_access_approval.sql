-- Access approval is for onboarding accounts without an existing application profile.
-- Existing profile roles and activation state must only be changed through the dedicated admin profile controls.
create or replace function public.yesboss_review_access_request(
  p_request_id uuid,
  p_decision text,
  p_driver_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_request public.office_access_requests%rowtype;
  v_driver_id text;
begin
  if not public.is_yesboss_admin() then
    raise exception 'Admin access required';
  end if;

  if p_decision not in ('approve','reject') then
    raise exception 'Decision must be approve or reject';
  end if;

  select * into v_request
  from public.office_access_requests
  where id = p_request_id and status = 'pending'
  for update;

  if not found then
    raise exception 'Pending access request not found';
  end if;

  if p_decision = 'reject' then
    update public.office_access_requests
    set status = 'rejected', reviewed_at = now(), reviewed_by = auth.uid()
    where id = p_request_id;
    return jsonb_build_object('status','rejected');
  end if;

  -- Do not let an onboarding request overwrite an existing admin-managed profile.
  if exists (
    select 1 from public.profiles
    where id = v_request.user_id
  ) then
    raise exception 'User already has a YESBOSS profile; manage the existing profile directly';
  end if;

  if v_request.requested_role = 'driver' then
    v_driver_id := coalesce(nullif(trim(p_driver_id),''), 'DRV-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)));
    if exists (select 1 from public.profiles where driver_id = v_driver_id) then
      raise exception 'Driver ID already exists';
    end if;
  else
    v_driver_id := null;
  end if;

  insert into public.profiles(id, full_name, role, is_active, driver_id)
  values (
    v_request.user_id,
    v_request.full_name,
    v_request.requested_role,
    true,
    v_driver_id
  );

  update public.office_access_requests
  set status = 'approved', driver_id = v_driver_id,
      reviewed_at = now(), reviewed_by = auth.uid()
  where id = p_request_id;

  return jsonb_build_object('status','approved','role',v_request.requested_role,'driver_id',v_driver_id);
end;
$function$;
