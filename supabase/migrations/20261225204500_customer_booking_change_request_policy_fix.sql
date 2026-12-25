-- Customer RLS cannot read operational bookings directly; validate ownership
-- through the customer's own linked request and let the staff RPC check trip state.
drop policy if exists customer_booking_change_requests_insert_own on public.customer_booking_change_requests;
create policy customer_booking_change_requests_insert_own
on public.customer_booking_change_requests for insert to authenticated
with check (
  customer_user_id = (select auth.uid())
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'customer' and p.is_active = true
  )
  and exists (
    select 1 from public.customer_booking_requests r
    where r.customer_user_id = (select auth.uid()) and r.linked_booking_id = booking_id
  )
);
