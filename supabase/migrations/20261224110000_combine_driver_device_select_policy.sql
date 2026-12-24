-- Preserve the exact admin-all / driver-own visibility while evaluating one SELECT policy.
drop policy if exists "Admins view driver device requests" on public.driver_device_access;
drop policy if exists "Drivers view their own device approval" on public.driver_device_access;

create policy "Permitted users view driver device requests"
on public.driver_device_access
for select
to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and lower(p.role) = 'admin'
      and p.is_active = true
  )
  or (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and lower(p.role) = 'driver'
        and p.is_active = true
    )
  )
);
