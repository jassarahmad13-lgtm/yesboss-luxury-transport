-- Corporate company-team administration.
-- Only an active Company Admin can list, add, or change members inside their own active tenant.
create or replace function public.yesboss_corporate_team_list(p_account_id uuid)
returns table(
  member_id uuid,
  user_id uuid,
  full_name text,
  email text,
  member_role text,
  member_status text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1
    from public.profiles caller
    join public.corporate_account_members admin_member
      on admin_member.user_id=caller.id
    join public.corporate_accounts account
      on account.id=admin_member.account_id
    where caller.id=auth.uid()
      and caller.role='customer'
      and caller.is_active is true
      and admin_member.account_id=p_account_id
      and admin_member.member_role='company_admin'
      and admin_member.status='active'
      and account.status='active'
  ) then
    raise exception 'Only an active Company Admin can manage this company team.';
  end if;

  return query
  select member.id, member.user_id, profile.full_name, auth_user.email,
         member.member_role, member.status
  from public.corporate_account_members member
  join public.profiles profile on profile.id=member.user_id
  join auth.users auth_user on auth_user.id=member.user_id
  where member.account_id=p_account_id
  order by case when member.member_role='company_admin' then 0 else 1 end,
           lower(coalesce(profile.full_name,'')), lower(auth_user.email);
end;
$$;

create or replace function public.yesboss_corporate_team_add(
  p_account_id uuid,
  p_member_email text,
  p_member_role text default 'booker'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_member_id uuid;
  v_existing_status text;
  v_email text := lower(trim(coalesce(p_member_email,'')));
begin
  if auth.uid() is null or not exists (
    select 1
    from public.profiles caller
    join public.corporate_account_members admin_member
      on admin_member.user_id=caller.id
    join public.corporate_accounts account
      on account.id=admin_member.account_id
    where caller.id=auth.uid()
      and caller.role='customer'
      and caller.is_active is true
      and admin_member.account_id=p_account_id
      and admin_member.member_role='company_admin'
      and admin_member.status='active'
      and account.status='active'
  ) then
    raise exception 'Only an active Company Admin can manage this company team.';
  end if;

  if p_member_role is null or p_member_role not in ('company_admin','booker','viewer') then
    raise exception 'Choose a valid company role.';
  end if;
  if length(v_email) not between 5 and 254 or position('@' in v_email)=0 then
    raise exception 'Enter a valid email address for an existing YESBOSS customer account.';
  end if;

  select profile.id into v_user_id
  from auth.users auth_user
  join public.profiles profile on profile.id=auth_user.id
  where lower(auth_user.email)=v_email
    and profile.role='customer'
    and profile.is_active is true
  limit 1;

  if v_user_id is null then
    raise exception 'No active YESBOSS customer account was found for this email. The person must register first.';
  end if;
  if v_user_id=auth.uid() then
    raise exception 'You are already a Company Admin of this account.';
  end if;

  select member.id,member.status into v_member_id,v_existing_status
  from public.corporate_account_members member
  where member.account_id=p_account_id and member.user_id=v_user_id
  for update;

  if found then
    if v_existing_status='active' then
      raise exception 'This customer is already an active member of the company.';
    end if;
    update public.corporate_account_members
    set member_role=p_member_role,status='active',invited_by=auth.uid()
    where id=v_member_id;
    return v_member_id;
  end if;

  insert into public.corporate_account_members(account_id,user_id,member_role,status,invited_by)
  values(p_account_id,v_user_id,p_member_role,'active',auth.uid())
  returning id into v_member_id;

  return v_member_id;
end;
$$;

create or replace function public.yesboss_corporate_team_update_member(
  p_account_id uuid,
  p_member_id uuid,
  p_member_role text,
  p_member_status text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target public.corporate_account_members%rowtype;
begin
  if auth.uid() is null or not exists (
    select 1
    from public.profiles caller
    join public.corporate_account_members admin_member
      on admin_member.user_id=caller.id
    join public.corporate_accounts account
      on account.id=admin_member.account_id
    where caller.id=auth.uid()
      and caller.role='customer'
      and caller.is_active is true
      and admin_member.account_id=p_account_id
      and admin_member.member_role='company_admin'
      and admin_member.status='active'
      and account.status='active'
  ) then
    raise exception 'Only an active Company Admin can manage this company team.';
  end if;

  if p_member_role is null or p_member_role not in ('company_admin','booker','viewer')
     or p_member_status is null or p_member_status not in ('active','suspended') then
    raise exception 'Choose a valid company role and membership status.';
  end if;

  select * into v_target
  from public.corporate_account_members member
  where member.id=p_member_id and member.account_id=p_account_id
  for update;
  if not found then
    raise exception 'The company member was not found.';
  end if;
  if v_target.user_id=auth.uid() then
    raise exception 'You cannot change your own Company Admin access.';
  end if;

  if v_target.member_role='company_admin' and v_target.status='active'
     and (p_member_role<>'company_admin' or p_member_status<>'active')
     and (
       select count(*) from public.corporate_account_members active_admin
       where active_admin.account_id=p_account_id
         and active_admin.member_role='company_admin'
         and active_admin.status='active'
     )<=1 then
    raise exception 'A company must keep at least one active Company Admin.';
  end if;

  update public.corporate_account_members
  set member_role=p_member_role,status=p_member_status
  where id=p_member_id and account_id=p_account_id;
  return true;
end;
$$;

revoke all on function public.yesboss_corporate_team_list(uuid) from public,anon;
revoke all on function public.yesboss_corporate_team_add(uuid,text,text) from public,anon;
revoke all on function public.yesboss_corporate_team_update_member(uuid,uuid,text,text) from public,anon;
grant execute on function public.yesboss_corporate_team_list(uuid) to authenticated;
grant execute on function public.yesboss_corporate_team_add(uuid,text,text) to authenticated;
grant execute on function public.yesboss_corporate_team_update_member(uuid,uuid,text,text) to authenticated;
