-- YESBOSS: one approved device per driver
-- Run this migration in Supabase SQL Editor before enabling device checks in the app.

create table if not exists public.driver_device_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  device_id text not null,
  status text not null default 'pending' check (status in ('pending','approved','revoked')),
  requested_at timestamptz not null default now(),
  approved_at timestamptz,
  approved_by uuid references auth.users(id)
);

alter table public.driver_device_access enable row level security;

drop policy if exists "Admins view driver device requests" on public.driver_device_access;
create policy "Admins view driver device requests"
on public.driver_device_access for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and lower(p.role) = 'admin' and p.is_active = true
  )
);

create or replace function public.yesboss_request_driver_device(p_device_id text)
returns text
language plpgsql
security definer
set search_path = public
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
    insert into public.driver_device_access(user_id, device_id, status)
    values (v_uid, p_device_id, 'pending');
    return 'pending';
  end if;

  if v_existing.device_id = p_device_id and v_existing.status = 'approved' then return 'approved'; end if;
  if v_existing.device_id = p_device_id and v_existing.status = 'pending' then return 'pending'; end if;
  if v_existing.status = 'approved' and v_existing.device_id <> p_device_id then return 'blocked'; end if;

  update public.driver_device_access
  set device_id = p_device_id, status = 'pending', requested_at = now(),
      approved_at = null, approved_by = null
  where user_id = v_uid;
  return 'pending';
end;
$$;

create or replace function public.yesboss_approve_driver_device(p_driver_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and lower(p.role) = 'admin' and p.is_active = true
  ) then raise exception 'Admin access required'; end if;

  update public.driver_device_access
  set status = 'approved', approved_at = now(), approved_by = auth.uid()
  where user_id = p_driver_user_id and status = 'pending';

  if not found then raise exception 'No pending device request found'; end if;
end;
$$;

create or replace function public.yesboss_revoke_driver_device(p_driver_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and lower(p.role) = 'admin' and p.is_active = true
  ) then raise exception 'Admin access required'; end if;

  update public.driver_device_access
  set status = 'revoked', approved_at = null, approved_by = auth.uid()
  where user_id = p_driver_user_id;

  if not found then raise exception 'Device record not found'; end if;
end;
$$;

revoke all on function public.yesboss_request_driver_device(text) from public;
revoke all on function public.yesboss_approve_driver_device(uuid) from public;
revoke all on function public.yesboss_revoke_driver_device(uuid) from public;
grant execute on function public.yesboss_request_driver_device(text) to authenticated;
grant execute on function public.yesboss_approve_driver_device(uuid) to authenticated;
grant execute on function public.yesboss_revoke_driver_device(uuid) to authenticated;
