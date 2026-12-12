-- YESBOSS: foreign-key indexes and duplicate permissive-policy cleanup.
-- Applied to the live Supabase project as migration 20261212011842.

CREATE INDEX IF NOT EXISTS booking_events_actor_user_id_idx ON public.booking_events (actor_user_id);
CREATE INDEX IF NOT EXISTS booking_events_booking_id_idx ON public.booking_events (booking_id);
CREATE INDEX IF NOT EXISTS booking_events_driver_id_idx ON public.booking_events (driver_id);
CREATE INDEX IF NOT EXISTS booking_photos_booking_id_idx ON public.booking_photos (booking_id);
CREATE INDEX IF NOT EXISTS booking_photos_uploaded_by_idx ON public.booking_photos (uploaded_by);
CREATE INDEX IF NOT EXISTS bookings_assigned_by_idx ON public.bookings (assigned_by);
CREATE INDEX IF NOT EXISTS bookings_assigned_driver_idx ON public.bookings (assigned_driver);
CREATE INDEX IF NOT EXISTS bookings_created_by_idx ON public.bookings (created_by);
CREATE INDEX IF NOT EXISTS driver_device_access_approved_by_idx ON public.driver_device_access (approved_by);
CREATE INDEX IF NOT EXISTS expenses_created_by_idx ON public.expenses (created_by);
CREATE INDEX IF NOT EXISTS profiles_vehicle_id_idx ON public.profiles (vehicle_id);
CREATE INDEX IF NOT EXISTS vehicles_driver_id_idx ON public.vehicles (driver_id);

DROP POLICY IF EXISTS photos_insert_staff_or_assigned_driver ON public.booking_photos;
DROP POLICY IF EXISTS photos_read_staff_or_uploader ON public.booking_photos;

DROP POLICY IF EXISTS vehicles_staff_manage ON public.vehicles;
CREATE POLICY vehicles_staff_insert ON public.vehicles
  FOR INSERT TO authenticated WITH CHECK (is_staff());
CREATE POLICY vehicles_staff_update ON public.vehicles
  FOR UPDATE TO authenticated USING (is_staff()) WITH CHECK (is_staff());
CREATE POLICY vehicles_staff_delete ON public.vehicles
  FOR DELETE TO authenticated USING (is_staff());
