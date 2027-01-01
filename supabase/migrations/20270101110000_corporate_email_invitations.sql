-- Secure email invitations for new corporate team members.
-- Raw tokens are delivered only in the invitation redirect URL; the database stores SHA-256 hashes.
create table if not exists public.corporate_account_invitations (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.corporate_accounts(id) on delete cascade,
  email text not null check (length(trim(email)) between 5 and 254),
  member_role text not null check (member_role in ('company_admin','booker','viewer')),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  invited_by uuid references public.profiles(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','accepted','revoked','expired','failed')),
  expires_at timestamptz not null,
  accepted_by uuid references public.profiles(id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status='accepted') = (accepted_at is not null))
);

create index if not exists corporate_invites_account_created_idx
  on public.corporate_account_invitations(account_id,created_at desc);
create index if not exists corporate_invites_email_status_idx
  on public.corporate_account_invitations(lower(email),status,expires_at);
create index if not exists corporate_invites_inviter_created_idx
  on public.corporate_account_invitations(invited_by,created_at desc);
create index if not exists corporate_invites_email_created_idx
  on public.corporate_account_invitations(lower(email),created_at desc);

create unique index if not exists corporate_invites_one_pending_email_per_account
  on public.corporate_account_invitations(account_id,lower(email))
  where status='pending';

alter table public.corporate_account_invitations enable row level security;
revoke all on public.corporate_account_invitations from public,anon,authenticated;

create or replace function public.yesboss_accept_corporate_invitation(p_token_hash text)
returns table(account_id uuid, member_role text, already_member boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invite public.corporate_account_invitations%rowtype;
  v_email text;
  v_member_id uuid;
  v_existing_status text;
begin
  if auth.uid() is null then
    raise exception 'Sign in with the invited email address to accept this invitation.';
  end if;
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'This invitation link is invalid.';
  end if;

  select lower(trim(u.email)) into v_email
  from auth.users u
  where u.id=auth.uid() and u.email_confirmed_at is not null;

  if v_email is null then
    raise exception 'Verify the invited email address before accepting this invitation.';
  end if;

  select i.* into v_invite
  from public.corporate_account_invitations i
  where i.token_hash=p_token_hash
  for update;

  if not found then
    raise exception 'This invitation link is invalid or has already been used.';
  end if;
  if v_invite.status<>'pending' then
    raise exception 'This invitation is no longer active.';
  end if;
  if v_invite.expires_at<=now() then
    -- Raising an exception rolls back this transaction, so do not attempt a status update here.
    -- Expiry is enforced by expires_at; the next invite request revokes any pending predecessor.
    raise exception 'This invitation has expired. Ask your Company Admin to send a new one.';
  end if;
  if lower(trim(v_invite.email))<>v_email then
    raise exception 'Sign in using the exact email address this invitation was sent to.';
  end if;
  if not exists (
    select 1 from public.corporate_accounts a
    where a.id=v_invite.account_id and a.status='active'
  ) then
    raise exception 'This company account is not active. Contact YESBOSS.';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id=auth.uid() and p.role='customer' and p.is_active is true
  ) then
    raise exception 'An active YESBOSS Customer profile is required before joining a company.';
  end if;

  select m.id,m.status into v_member_id,v_existing_status
  from public.corporate_account_members m
  where m.account_id=v_invite.account_id and m.user_id=auth.uid()
  for update;

  if found and v_existing_status='active' then
    raise exception 'You are already an active member of this company.';
  elsif found then
    update public.corporate_account_members
    set member_role=v_invite.member_role,status='active',invited_by=v_invite.invited_by
    where id=v_member_id;
  else
    insert into public.corporate_account_members(account_id,user_id,member_role,status,invited_by)
    values(v_invite.account_id,auth.uid(),v_invite.member_role,'active',v_invite.invited_by);
  end if;

  update public.corporate_account_invitations
  set status='accepted',accepted_by=auth.uid(),accepted_at=now(),updated_at=now()
  where id=v_invite.id and status='pending';

  return query select v_invite.account_id,v_invite.member_role,(v_member_id is not null);
end;
$$;

revoke all on function public.yesboss_accept_corporate_invitation(text) from public,anon;
grant execute on function public.yesboss_accept_corporate_invitation(text) to authenticated;
