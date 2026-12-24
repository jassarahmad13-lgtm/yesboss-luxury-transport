-- Customer accounts may create requests only in the unreviewed state.
-- Office-only review and booking-link fields are set by trusted office workflows.
drop policy if exists customer_requests_create_own on public.customer_booking_requests;

create policy customer_requests_create_own
on public.customer_booking_requests
for insert
to authenticated
with check (
  customer_user_id = (select auth.uid())
  and exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'customer'
      and p.is_active = true
  )
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
  and linked_booking_id is null
);
