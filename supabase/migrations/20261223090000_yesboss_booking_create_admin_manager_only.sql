-- Booking creation is an office-controlled operation. Keep the table policy
-- aligned with the Admin/Manager checks in the booking forms and bulk RPC.
drop policy if exists bookings_staff_create on public.bookings;

create policy bookings_office_create
on public.bookings
for insert
to authenticated
with check (
  exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('admin', 'manager')
      and p.is_active is true
  )
);
