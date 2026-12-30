create or replace function public.yesboss_review_account_deletion_request(
  p_request_id uuid,
  p_status text,
  p_office_notes text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_active = true and p.role in ('admin','manager')
  ) then
    raise exception 'Only an active YESBOSS admin or manager can review deletion requests.';
  end if;

  if p_status is null or p_status not in ('pending','under_review','approved','completed','rejected') then
    raise exception 'Invalid deletion request status.';
  end if;

  if p_status = 'completed' then
    raise exception 'Account deletion execution is not yet implemented. A request cannot be marked completed.';
  end if;

  update public.customer_account_deletion_requests
  set status = p_status,
      office_notes = left(p_office_notes, 2000),
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      completed_at = null
  where id = p_request_id;

  if not found then
    raise exception 'Deletion request not found.';
  end if;
end;
$function$;

revoke all on function public.yesboss_review_account_deletion_request(uuid,text,text) from public, anon;
grant execute on function public.yesboss_review_account_deletion_request(uuid,text,text) to authenticated;