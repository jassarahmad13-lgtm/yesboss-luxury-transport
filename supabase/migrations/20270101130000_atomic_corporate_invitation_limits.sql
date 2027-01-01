-- Serialize corporate invitation rate-limit checks and pending-invite replacement.
-- This closes the concurrent-request gap in application-level count-then-insert checks.
create or replace function public.yesboss_reserve_corporate_invitation(
  p_account_id uuid,
  p_email text,
  p_member_role text,
  p_token_hash text,
  p_invited_by uuid,
  p_expires_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invitation_id uuid;
  v_email text := lower(trim(coalesce(p_email,'')));
  v_account_count bigint;
  v_inviter_count bigint;
  v_recipient_count bigint;
begin
  if p_account_id is null or p_invited_by is null
     or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     or length(v_email)>254
     or p_member_role not in ('company_admin','booker','viewer')
     or p_token_hash !~ '^[0-9a-f]{64}$'
     or p_expires_at is null or p_expires_at<=pg_catalog.now() then
    raise exception 'Invalid corporate invitation reservation.';
  end if;

  -- Stable lock order: company, inviter, recipient. All three dimensions are serialized.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('yesboss-invite-account:'||p_account_id::text,0));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('yesboss-invite-inviter:'||p_invited_by::text,0));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('yesboss-invite-email:'||v_email,0));

  select count(*) into v_account_count
  from public.corporate_account_invitations
  where account_id=p_account_id and created_at>=pg_catalog.now()-interval '1 hour';
  if v_account_count>=20 then
    raise exception 'This company has reached its invitation limit of 20 emails per hour. Please try again later.';
  end if;

  select count(*) into v_inviter_count
  from public.corporate_account_invitations
  where invited_by=p_invited_by and created_at>=pg_catalog.now()-interval '1 hour';
  if v_inviter_count>=10 then
    raise exception 'You have reached your invitation limit of 10 emails per hour. Please try again later.';
  end if;

  select count(*) into v_recipient_count
  from public.corporate_account_invitations
  where lower(email)=v_email and created_at>=pg_catalog.now()-interval '1 hour';
  if v_recipient_count>=3 then
    raise exception 'This email address has received the maximum of 3 YESBOSS invitations in the last hour. Please try again later.';
  end if;

  update public.corporate_account_invitations
  set status='revoked',updated_at=pg_catalog.now()
  where account_id=p_account_id and lower(email)=v_email and status='pending';

  insert into public.corporate_account_invitations(
    account_id,email,member_role,token_hash,invited_by,expires_at,status
  ) values (
    p_account_id,v_email,p_member_role,p_token_hash,p_invited_by,p_expires_at,'pending'
  ) returning id into v_invitation_id;

  return v_invitation_id;
end;
$$;

revoke all on function public.yesboss_reserve_corporate_invitation(uuid,text,text,text,uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.yesboss_reserve_corporate_invitation(uuid,text,text,text,uuid,timestamptz) to service_role;
