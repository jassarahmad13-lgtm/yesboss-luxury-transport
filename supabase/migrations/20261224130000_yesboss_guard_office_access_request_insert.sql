-- Self-service access requests may only be created in the unreviewed state.
-- Admin review RPC owns status, driver assignment and review metadata.
drop policy if exists users_submit_own_access_request on public.office_access_requests;

create policy users_submit_own_access_request
on public.office_access_requests
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'pending'
  and driver_id is null
  and reviewed_at is null
  and reviewed_by is null
  and length(trim(full_name)) between 2 and 100
);
