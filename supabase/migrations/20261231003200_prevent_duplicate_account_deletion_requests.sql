-- Prevent concurrent duplicate open account-deletion requests per customer.
-- The profile row lock serializes requests from the same account; the partial
-- unique index is the database-level invariant if another write path is added.
create unique index if not exists customer_account_deletion_one_open_request_per_user
on public.customer_account_deletion_requests (user_id)
where user_id is not null and status in ('pending', 'under_review', 'approved');

create or replace function public.yesboss_request_account_deletion()
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_id uuid;
  v_email text;
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception 'Please sign in to request account deletion.';
  end if;

  -- Serialize requests for this customer before checking for an open request.
  perform 1
  from public.profiles p
  where p.id = v_user_id
    and p.role = 'customer'
    and p.is_active = true
  for update;

  if not found then
    raise exception 'An active Customer account is required.';
  end if;

  select u.email into v_email
  from auth.users u
  where u.id = v_user_id;

  if exists (
    select 1
    from public.customer_account_deletion_requests r
    where r.user_id = v_user_id
      and r.status in ('pending', 'under_review', 'approved')
  ) then
    raise exception 'A deletion request is already open for this account.';
  end if;

  insert into public.customer_account_deletion_requests(user_id, email_snapshot)
  values (v_user_id, v_email)
  returning id into v_id;

  return v_id;
end;
$function$;
