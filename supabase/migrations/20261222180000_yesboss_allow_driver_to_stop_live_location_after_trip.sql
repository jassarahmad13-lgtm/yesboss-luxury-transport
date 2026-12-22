-- Allow a driver to deactivate their own location row even after a trip
-- becomes completed/cancelled. Activating or keeping sharing active still
-- requires ownership of an active assigned trip.
drop policy if exists driver_live_locations_update_own_active_trip
  on public.driver_live_locations;

create policy driver_live_locations_update_own_active_trip
  on public.driver_live_locations
  for update
  to authenticated
  using (driver_user_id = (select auth.uid()))
  with check (
    driver_user_id = (select auth.uid())
    and (
      sharing_active = false
      or exists (
        select 1
        from public.bookings b
        where b.id = driver_live_locations.booking_id
          and b.assigned_driver = (select auth.uid())
          and b.status = any (array['accepted','arrived','guest_received']::text[])
      )
    )
  );
