-- Keep customer request state transitions atomic and office-authorized.
-- The conversion RPC is security-definer because direct authenticated UPDATE is revoked below;
-- it retains its own explicit active-staff authorization check.
alter function public.yesboss_convert_customer_request_to_booking(uuid) security definer;

create or replace function public.yesboss_review_customer_booking_request(
  p_request_id uuid,
  p_status text
)
returns table (request_id uuid, status text, linked_booking_id uuid)
language plpgsql
security definer
set search_path = public
as $$
declare
  req public.customer_booking_requests%rowtype;
begin
  if auth.uid() is null or not public.is_staff() then
    raise exception 'Only active YESBOSS office staff can review customer requests.';
  end if;

  if p_status not in ('contacted','confirmed','declined','cancelled') then
    raise exception 'Invalid customer request status.';
  end if;

  select * into req
  from public.customer_booking_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Customer request not found.';
  end if;

  -- Idempotent retries are safe, including a request already converted to a booking.
  if req.status = p_status then
    return query select req.id, req.status, req.linked_booking_id;
    return;
  end if;

  if req.linked_booking_id is not null then
    raise exception 'This request is already linked to a booking. Manage the operational booking instead.';
  end if;

  if not (
    (req.status = 'pending' and p_status in ('contacted','confirmed','declined','cancelled'))
    or (req.status = 'contacted' and p_status in ('confirmed','declined','cancelled'))
    or (req.status = 'confirmed' and p_status in ('declined','cancelled'))
  ) then
    raise exception 'This customer request status transition is not allowed.';
  end if;

  update public.customer_booking_requests
  set status = p_status,
      reviewed_by = auth.uid(),
      reviewed_at = now()
  where id = req.id;

  return query
    select r.id, r.status, r.linked_booking_id
    from public.customer_booking_requests r
    where r.id = req.id;
end;
$$;

revoke all on function public.yesboss_review_customer_booking_request(uuid,text) from public, anon;
grant execute on function public.yesboss_review_customer_booking_request(uuid,text) to authenticated;

-- All authenticated writes now go through the guarded review/conversion RPCs.
revoke update on table public.customer_booking_requests from authenticated;
