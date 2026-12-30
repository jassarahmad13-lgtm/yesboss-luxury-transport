-- Restrict deletion-request reviews to a server-side RPC.
-- Office users cannot directly rewrite requester identity, request time, or reviewer identity.
revoke update on public.customer_account_deletion_requests from authenticated;

create or replace function public.yesboss_review_account_deletion_request(
  p_request_id uuid,
  p_status text,
  p_office_notes text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_active = true and p.role in ('admin','manager')
  ) then
    raise exception 'Only an active YESBOSS admin or manager can review deletion requests.';
  end if;

  if p_status not in ('pending','under_review','approved','completed','rejected') then
    raise exception 'Invalid deletion request status.';
  end if;

  update public.customer_account_deletion_requests
  set status = p_status,
      office_notes = left(p_office_notes, 2000),
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      completed_at = case when p_status = 'completed' then now() else null end
  where id = p_request_id;

  if not found then
    raise exception 'Deletion request not found.';
  end if;
end;
$$;

revoke all on function public.yesboss_review_account_deletion_request(uuid,text,text) from public, anon;
grant execute on function public.yesboss_review_account_deletion_request(uuid,text,text) to authenticated;
